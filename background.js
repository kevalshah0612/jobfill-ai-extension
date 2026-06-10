'use strict';

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'PARSE_TEX') {
    try {
      sendResponse({ structured: parseTex(msg.text) });
    } catch (e) {
      sendResponse({ error: e.message });
    }
  }
  return true;
});

// ── TEX Parser ────────────────────────────────────────────────────────────────

function parseTex(tex) {

  // ── Simple \def\myKey{value} extractor ──────────────────────
  function getDef(name) {
    const m = tex.match(new RegExp('\\\\def\\\\' + name + '\\{([^}]*)\\}'));
    return m ? m[1].trim() : '';
  }

  // ── Contact ──────────────────────────────────────────────────
  const contact = {
    name:     getDef('myName'),
    phone:    getDef('myPhone'),
    email:    getDef('myEmail'),
    linkedin: getDef('myLinkedInURL'),
    github:   getDef('myGitHubURL'),
    summary:  getDef('mySummary'),
  };

  // ── Skills ───────────────────────────────────────────────────
  const skills = [];
  const skillsBlock = tex.match(/\\newcommand\{\\skillsTable\}\{%?([\s\S]*?)\n\}/);
  if (skillsBlock) {
    const valueMatches = skillsBlock[1].matchAll(/\{:\s*([^}]+)\}/g);
    for (const m of valueMatches) {
      m[1].split(',').map(s => s.trim().replace(/\\?%.*/, '').trim())
        .filter(Boolean).forEach(s => skills.push(s));
    }
  }

  // ── Helper: parse \resumeSubheading blocks from a tex snippet ──
  // FIX: added %? after each \} to handle trailing LaTeX comment chars like }%\n{
  function parseSubheadings(snippet) {
    const results = [];
    const re = /\\resumeSubheading\s*\{([^}]*)\}%?\s*\{([^}]*)\}%?\s*\{([^}]*)\}%?\s*\{([^}]*)\}([\s\S]*?)(?=\\resumeSubheading|$)/g;
    let m;
    while ((m = re.exec(snippet)) !== null) {
      const bullets = [];
      const bRe = /\\resumeItem\{((?:[^{}]|\{[^}]*\})*)\}/g;
      let bm;
      while ((bm = bRe.exec(m[5])) !== null) {
        bullets.push(bm[1]
          .replace(/\\[a-zA-Z]+\{([^}]*)\}/g, '$1')
          .replace(/\\([#$%&_{}])/g, '$1')
          .replace(/\\\\/g, '')
          .trim());
      }
      const rawDates = m[4].trim();
      const dateParts = rawDates.split(/\s*--\s*/).map(s => s.trim());
      results.push({
        company:   m[1].trim(),
        location:  m[2].trim(),
        title:     m[3].trim()
          .replace(/\\\\[\s\S]*$/, '')          // strip LaTeX \\ line break + anything after
          .replace(/\s*\$.*?\$/g, '')           // strip inline math $...$
          .replace(/\\[a-zA-Z]+\{([^}]*)\}/g, '$1') // unwrap \cmd{text}
          .replace(/\\([#$%&_{}|])/g, '$1')    // unescape special chars
          .trim(),
        rawDates,
        startDate: dateParts[0] || '',
        endDate:   dateParts[1] || '',
        isCurrent: /present|current/i.test(dateParts[1] || ''),
        bullets,
      });
    }
    return results;
  }

  // ── Experience ───────────────────────────────────────────────
  // FIX: New strategy — read \experienceList to find which \jobXXX commands are
  // referenced, then extract each command's content individually. This avoids the
  // broken lookahead in the old regex that could not match multi-char job names.
  const experience = [];

  // Step 1: find \experienceList and collect referenced \jobXXX names (in order)
  const expListM = tex.match(/\\newcommand\{\\experienceList\}\{%([\s\S]*?)(?=\\newcommand\{|$)/);
  if (expListM) {
    const refs = [];
    const refRe = /\\(job[A-Z][A-Za-z0-9]*)/g;
    let rm;
    while ((rm = refRe.exec(expListM[1])) !== null) refs.push(rm[1]);

    // Step 2: for each referenced job command, extract and parse its subheadings
    for (const jobName of refs) {
      const esc = jobName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const dm = tex.match(new RegExp(`\\\\newcommand\\{\\\\${esc}\\}\\{%([\\s\\S]*?)(?=\\\\newcommand\\{|$)`));
      if (dm) parseSubheadings(dm[1]).forEach(e => experience.push(e));
    }
  }

  // Fallback: if no \experienceList macro, try \experienceList as flat subheadings
  if (!experience.length) {
    const expBlock = tex.match(/\\newcommand\{\\experienceList\}\{%([\s\S]*?)(?=\\newcommand\{|$)/i);
    if (expBlock) parseSubheadings(expBlock[1]).forEach(e => experience.push(e));
  }

  // Second fallback: directly look for any \jobXXX commands with all-caps suffixes
  if (!experience.length) {
    const jobCmdRe = /\\newcommand\{\\job([A-Z][A-Z]+)\}\{%([\s\S]*?)(?=\\newcommand\{|$)/g;
    let jm;
    while ((jm = jobCmdRe.exec(tex)) !== null) {
      parseSubheadings(jm[2]).forEach(e => experience.push(e));
    }
  }

  // ── Education ────────────────────────────────────────────────
  const education = [];
  const eduBlock = tex.match(/\\newcommand\{\\educationList\}\{%([\s\S]*?)(?=\\newcommand\{\\skills)/i);
  if (eduBlock) {
    parseSubheadings(eduBlock[1]).forEach(entry => {
      const parts = entry.title.split(',').map(s => s.trim());
      const gpaMatch = parts.find(p => /gpa/i.test(p));
      education.push({
        school:    entry.company,
        location:  entry.location,
        degree:    parts[0] || '',
        major:     parts[1] || '',
        gpa:       gpaMatch ? gpaMatch.replace(/gpa[:\s]*/i, '').trim() : '',
        startDate: entry.startDate,
        endDate:   entry.endDate,
        isCurrent: entry.isCurrent,
      });
    });
  }

  // ── Projects ─────────────────────────────────────────────────
  const projects = [];
  const projRe = /\\resumeProjectHeading\s*\{([\s\S]*?)\}\s*\{([^}]*)\}([\s\S]*?)(?=\\resumeProjectHeading|\\end\{|$)/g;
  let pm;
  while ((pm = projRe.exec(tex)) !== null) {
    const titleM = pm[1].match(/\\underline\{([^}]+)\}/);
    const techM  = pm[1].match(/\\emph\{([^}]+)\}/);
    const bullets = [];
    const bRe = /\\resumeItem\{([^}]*)\}/g;
    let bm;
    while ((bm = bRe.exec(pm[3])) !== null) bullets.push(bm[1].trim());
    if (titleM) {
      projects.push({
        title:   titleM[1].trim(),
        tech:    techM ? techM[1].trim() : '',
        year:    pm[2].trim(),
        bullets,
      });
    }
  }

  return { contact, skills, experience, education, projects };
}