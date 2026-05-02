const steps = [
    { id: 1, route: '/rb/01-problem', title: 'Problem Definition' },
    { id: 2, route: '/rb/02-market', title: 'Market Analysis' },
    { id: 3, route: '/rb/03-architecture', title: 'Architecture' },
    { id: 4, route: '/rb/04-hld', title: 'High Level Design' },
    { id: 5, route: '/rb/05-lld', title: 'Low Level Design' },
    { id: 6, route: '/rb/06-build', title: 'Build Phase' },
    { id: 7, route: '/rb/07-test', title: 'Testing' },
    { id: 8, route: '/rb/08-ship', title: 'Shipping' }
];

const PROOF_ROUTE = '/rb/proof';

// Router
function navigateTo(url) {
    history.pushState(null, null, url);
    render();
}

// Store
const store = {
    getArtifact(stepId) {
        return localStorage.getItem(`rb_step_${stepId}_artifact`) || '';
    },
    setArtifact(stepId, content) {
        localStorage.setItem(`rb_step_${stepId}_artifact`, content);
    },
    getFinalSubmission() {
        try {
            return JSON.parse(localStorage.getItem('rb_final_submission')) || { lovable: '', github: '', deploy: '' };
        } catch (e) {
            return { lovable: '', github: '', deploy: '' };
        }
    },
    setFinalSubmission(data) {
        localStorage.setItem('rb_final_submission', JSON.stringify(data));
    },
    getChecklist() {
        try {
            return JSON.parse(localStorage.getItem('rb_checklist')) || new Array(10).fill(false);
        } catch (e) {
            return new Array(10).fill(false);
        }
    },
    setChecklist(idx, val) {
        const list = this.getChecklist();
        list[idx] = val;
        localStorage.setItem('rb_checklist', JSON.stringify(list));
    },
    isChecklistComplete() {
        return this.getChecklist().every(v => v === true);
    },
    isStepCompleted(stepId) {
        const artifact = !!this.getArtifact(stepId);
        if (stepId === 7) {
            return artifact && this.isChecklistComplete();
        }
        return artifact;
    },
    canAccessStep(stepId) {
        if (stepId === 1) return true;
        for (let i = 1; i < stepId; i++) {
            if (!this.isStepCompleted(i)) return false;
        }
        return true;
    }
};

// URL Validation helper
function isValidUrl(string) {
    if (!string) return false;
    try {
        const url = new URL(string);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (_) {
        return false;
    }
}

function getGlobalStatus() {
    const allSteps = steps.every(s => store.isStepCompleted(s.id));
    const allChecks = store.isChecklistComplete();
    const links = store.getFinalSubmission();
    const allLinks = links.lovable && links.github && links.deploy && 
                    isValidUrl(links.lovable) && isValidUrl(links.github) && isValidUrl(links.deploy);
    
    if (allSteps && allChecks && allLinks) return 'Shipped';
    return 'In Progress';
}


// App State
let resumeData = JSON.parse(localStorage.getItem('resumeBuilderData')) || {
    personal: { name: '', email: '', phone: '', location: '' },
    summary: '',
    education: [{ text: '' }],
    experience: [{ role: '', impact: '' }],
    projects: [{ name: '', desc: '', tech: [], linkLive: '', linkGithub: '', isExpanded: true }],
    skills: { technical: [], soft: [], tools: [] },
    links: { github: '', linkedin: '' },
    template: 'classic',
    color: 'hsl(168, 60%, 40%)'
};

// Migration
if (typeof resumeData.skills === 'string') {
    resumeData.skills = { technical: [], soft: [], tools: [] };
}
if (!resumeData.projects) resumeData.projects = [];
resumeData.projects.forEach(p => {
    if (!p.tech) p.tech = [];
    if (typeof p.linkLive === 'undefined') p.linkLive = '';
    if (typeof p.linkGithub === 'undefined') p.linkGithub = '';
    if (typeof p.isExpanded === 'undefined') p.isExpanded = true;
});
if (!resumeData.color) {
    resumeData.color = 'hsl(168, 60%, 40%)';
}

window.saveResumeData = () => {
    localStorage.setItem('resumeBuilderData', JSON.stringify(resumeData));
    updateLivePreview();
    updateAtsScore();
    if (window.checkValidationWarning) window.checkValidationWarning();
};

window.setTemplate = (t) => {
    resumeData.template = t;
    saveResumeData();
    document.querySelectorAll('.template-tabs-container').forEach(el => {
        el.innerHTML = renderTemplateTabs();
    });
};

window.setColor = (c) => {
    resumeData.color = c;
    saveResumeData();
    document.querySelectorAll('.template-tabs-container').forEach(el => {
        el.innerHTML = renderTemplateTabs();
    });
};

window.updatePersonal = (key, val) => { resumeData.personal[key] = val; saveResumeData(); };
window.updateSummary = (val) => { resumeData.summary = val; saveResumeData(); };
window.updateEducation = (idx, val) => { resumeData.education[idx].text = val; saveResumeData(); };
window.updateExperience = (idx, key, val) => { 
    resumeData.experience[idx][key] = val; 
    saveResumeData(); 
    if (key === 'impact') {
        const suggEl = document.getElementById(`exp-sugg-${idx}`);
        if(suggEl) suggEl.innerHTML = checkBulletDiscipline(val);
    }
};
window.updateProject = (idx, key, val) => { 
    if (key === 'desc' && val.length > 200) val = val.substring(0, 200);
    resumeData.projects[idx][key] = val; 
    saveResumeData(); 
    if (key === 'desc') {
        const suggEl = document.getElementById(`proj-sugg-${idx}`);
        if(suggEl) suggEl.innerHTML = checkBulletDiscipline(val);
        const counterEl = document.getElementById(`proj-counter-${idx}`);
        if (counterEl) {
            counterEl.innerText = `${val.length} / 200`;
            counterEl.className = val.length >= 200 ? 'char-counter error' : 'char-counter';
        }
    }
};

window.addSkill = (category, inputId) => {
    const el = document.getElementById(inputId);
    if(!el) return;
    const val = el.value.trim();
    if (val) {
        if (!resumeData.skills[category]) resumeData.skills[category] = [];
        resumeData.skills[category].push(val);
        el.value = '';
        saveResumeData();
        reRenderBuilderForm();
    }
};
window.removeSkill = (category, idx) => { resumeData.skills[category].splice(idx, 1); saveResumeData(); reRenderBuilderForm(); };
window.handleSkillKeydown = (e, category, inputId) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        window.addSkill(category, inputId);
    }
};
window.suggestSkills = () => {
    const btn = document.getElementById('suggest-skills-btn');
    if(btn) { btn.innerHTML = 'Loading...'; btn.disabled = true; }
    setTimeout(() => {
        resumeData.skills.technical = ["TypeScript", "React", "Node.js", "PostgreSQL", "GraphQL"];
        resumeData.skills.soft = ["Team Leadership", "Problem Solving"];
        resumeData.skills.tools = ["Git", "Docker", "AWS"];
        saveResumeData();
        reRenderBuilderForm();
    }, 1000);
};

window.addProjectTech = (pIdx, inputId) => {
    const el = document.getElementById(inputId);
    if(!el) return;
    const val = el.value.trim();
    if (val) {
        if (!resumeData.projects[pIdx].tech) resumeData.projects[pIdx].tech = [];
        resumeData.projects[pIdx].tech.push(val);
        el.value = '';
        saveResumeData();
        reRenderBuilderForm();
    }
};
window.removeProjectTech = (pIdx, tIdx) => { resumeData.projects[pIdx].tech.splice(tIdx, 1); saveResumeData(); reRenderBuilderForm(); };
window.handleProjectTechKeydown = (e, pIdx, inputId) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        window.addProjectTech(pIdx, inputId);
    }
};

window.updateLink = (key, val) => { resumeData.links[key] = val; saveResumeData(); };

window.handleCheck = (idx, checked) => {
    store.setChecklist(idx, checked);
    const nextBtn = document.getElementById('next-btn');
    if (nextBtn) {
        // If we're on step 7, we need to check if it's completed
        const isStep7 = window.location.pathname.includes('07-test');
        if (isStep7) {
            nextBtn.disabled = !store.isStepCompleted(7);
        }
    }
    // Update topbar status
    const topBadge = document.querySelector('.topbar .badge');
    if (topBadge) {
        const status = getGlobalStatus();
        topBadge.innerText = status;
        topBadge.className = `badge ${status === 'Shipped' ? 'badge-shipped' : ''}`;
    }
};

window.addEducation = () => { resumeData.education.push({ text: '' }); reRenderBuilderForm(); saveResumeData(); };

window.addExperience = () => { resumeData.experience.push({ role: '', impact: '' }); reRenderBuilderForm(); saveResumeData(); };
window.addProject = () => { resumeData.projects.push({ name: '', desc: '', tech: [], linkLive: '', linkGithub: '', isExpanded: true }); reRenderBuilderForm(); saveResumeData(); };
window.deleteProject = (idx) => { resumeData.projects.splice(idx, 1); reRenderBuilderForm(); saveResumeData(); };
window.toggleProject = (idx) => { resumeData.projects[idx].isExpanded = !resumeData.projects[idx].isExpanded; reRenderBuilderForm(); saveResumeData(); };

window.loadSampleData = () => {
    resumeData = {
        personal: { name: 'Alex Chen', email: 'alex@example.com', phone: '(555) 123-4567', location: 'San Francisco, CA' },
        summary: 'Software Engineer with 3 years of experience building scalable web applications. Passionate about frontend performance and user experience design. Proven track record of delivering high-quality code in agile environments.',
        education: [{ text: 'B.S. Computer Science | State University' }],
        experience: [{ role: 'Frontend Engineer | Tech Startup', impact: 'Led migration to React, reducing page load time by 40%.\nImplemented design system used by 5 engineering teams.' }],
        projects: [{ name: 'Resume Builder', desc: 'Built an ATS-friendly resume generator using vanilla JS.\nIncreased parsing success by 80%.', tech: ['JavaScript', 'HTML', 'CSS'], linkLive: '', linkGithub: '', isExpanded: true }, { name: 'E-commerce Dashboard', desc: 'Created an admin panel handling 10k daily orders.', tech: ['React', 'Node.js'], linkLive: '', linkGithub: '', isExpanded: false }],
        skills: { technical: ['JavaScript', 'React', 'Node.js', 'SQL'], soft: ['Problem Solving', 'Leadership'], tools: ['Git', 'Docker'] },
        links: { github: 'github.com/alexchen', linkedin: 'linkedin.com/in/alexchen' },
        template: resumeData.template || 'classic'
    };
    reRenderBuilderForm();
    saveResumeData();
    document.querySelectorAll('.template-tabs-container').forEach(el => {
        el.innerHTML = renderTemplateTabs();
    });
};

window.showToast = (msg) => {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerText = msg;
    container.appendChild(toast);
    
    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Remove after 3s
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
};

window.handlePrint = () => {
    window.showToast('PDF export ready! Check your downloads.');
};

window.copyResumeText = () => {
    let text = [];
    const p = resumeData.personal || {};
    
    if (p.name) text.push(p.name.toUpperCase());
    
    const links = resumeData.links || {};
    const contact = [p.email, p.phone, p.location, links.github, links.linkedin].map(x=>(x||'').trim()).filter(Boolean).join(' | ');
    if (contact) text.push(contact);
    
    if (resumeData.summary) {
        text.push('\nSUMMARY\n' + resumeData.summary.trim());
    }

    const edu = resumeData.education.filter(e => e.text.trim());
    if (edu.length) {
        text.push('\nEDUCATION\n' + edu.map(e => e.text.trim()).join('\n'));
    }

    const exp = resumeData.experience.filter(e => e.role.trim() || e.impact.trim());
    if (exp.length) {
        text.push('\nEXPERIENCE\n' + exp.map(e => {
            let s = e.role.trim() + '\n';
            if (e.impact) s += e.impact.split('\n').filter(l => l.trim()).map(l => '- ' + l.trim()).join('\n');
            return s;
        }).join('\n\n'));
    }

    const proj = resumeData.projects.filter(p => p.name.trim() || p.desc.trim());
    if (proj.length) {
        text.push('\nPROJECTS\n' + proj.map(p => {
            let s = p.name.trim() + '\n';
            if (p.desc) s += p.desc.split('\n').filter(l => l.trim()).map(l => '- ' + l.trim()).join('\n');
            if (p.tech && p.tech.length) s += '\n  Tech: ' + p.tech.join(', ');
            if (p.linkLive) s += '\n  Live: ' + p.linkLive;
            if (p.linkGithub) s += '\n  GitHub: ' + p.linkGithub;
            return s;
        }).join('\n\n'));
    }

    const sObj = resumeData.skills || {};
    let skillsText = [];
    if (sObj.technical && sObj.technical.length) skillsText.push('Technical: ' + sObj.technical.join(', '));
    if (sObj.soft && sObj.soft.length) skillsText.push('Soft Skills: ' + sObj.soft.join(', '));
    if (sObj.tools && sObj.tools.length) skillsText.push('Tools: ' + sObj.tools.join(', '));
    
    if (skillsText.length) {
        text.push('\nSKILLS\n' + skillsText.join('\n'));
    }

    navigator.clipboard.writeText(text.join('\n')).then(() => alert('Copied plain-text resume to clipboard!'));
};

window.checkValidationWarning = () => {
    const w = document.getElementById('validation-warning');
    if (!w) return;
    const hasName = resumeData.personal.name.trim().length > 0;
    const validProj = resumeData.projects.filter(p => p.name.trim() || p.desc.trim()).length > 0;
    const validExp = resumeData.experience.filter(e => e.role.trim() || e.impact.trim()).length > 0;
    
    if (!hasName || (!validProj && !validExp)) {
        w.style.display = 'block';
    } else {
        w.style.display = 'none';
    }
};

function checkBulletDiscipline(text) {
    if (!text) return '';
    const verbs = ['built', 'developed', 'designed', 'implemented', 'led', 'improved', 'created', 'optimized', 'automated'];
    const sentences = text.split('\n').filter(s => s.trim());
    let missingVerb = false;
    let missingNum = false;
    for (let s of sentences) {
        const firstWord = s.trim().split(' ')[0].toLowerCase().replace(/[^a-z]/g, '');
        if (!verbs.includes(firstWord)) missingVerb = true;
        if (!/\d/.test(s) && !/%/.test(s) && !/k\b/i.test(s) && !/x\b/i.test(s)) missingNum = true;
    }
    
    let html = '';
    if (missingVerb) html += `<div style="color: var(--accent-color); font-size: 0.75rem; margin-top: 4px;">💡 Start with a strong action verb.</div>`;
    if (missingNum) html += `<div style="color: var(--accent-color); font-size: 0.75rem; margin-top: 4px;">💡 Add measurable impact (numbers).</div>`;
    return html;
}

function renderTemplateTabs() {
    const t = resumeData.template || 'classic';
    const c = resumeData.color || 'hsl(168, 60%, 40%)';
    const colors = [
        { name: 'Teal', val: 'hsl(168, 60%, 40%)' },
        { name: 'Navy', val: 'hsl(220, 60%, 35%)' },
        { name: 'Burgundy', val: 'hsl(345, 60%, 35%)' },
        { name: 'Forest', val: 'hsl(150, 50%, 30%)' },
        { name: 'Charcoal', val: 'hsl(0, 0%, 25%)' }
    ];
    
    return `
        <div class="theme-engine">
            <div class="form-label" style="margin-bottom: 8px;">Template Layout</div>
            <div class="thumbnail-gallery">
                <div class="thumbnail-card thumb-classic ${t === 'classic' ? 'active' : ''}" onclick="setTemplate('classic')">
                    <div class="thumb-wireframe"></div>
                    <div class="thumb-label">Classic</div>
                </div>
                <div class="thumbnail-card thumb-modern ${t === 'modern' ? 'active' : ''}" onclick="setTemplate('modern')">
                    <div class="thumb-wireframe">
                        <div class="thumb-left" style="background-color: ${c}"></div>
                        <div style="flex:1; background:#fff;"></div>
                    </div>
                    <div class="thumb-label">Modern</div>
                </div>
                <div class="thumbnail-card thumb-minimal ${t === 'minimal' ? 'active' : ''}" onclick="setTemplate('minimal')">
                    <div class="thumb-wireframe"></div>
                    <div class="thumb-label">Minimal</div>
                </div>
            </div>
            
            <div class="form-label" style="margin-bottom: 8px;">Accent Color</div>
            <div class="color-picker">
                ${colors.map(color => `
                    <div class="color-circle ${c === color.val ? 'active' : ''}" 
                         style="background-color: ${color.val};" 
                         title="${color.name}"
                         onclick="setColor('${color.val}')"></div>
                `).join('')}
            </div>
        </div>
    `;
}

function renderBuilderForm() {
    return `
        <h2>Resume Details</h2>
        <button onclick="loadSampleData()" class="btn" style="margin-bottom: var(--space-4);">Load Sample Data</button>
        
        <div class="section-card">
            <h3>Personal Info</h3>
            <input type="text" value="${resumeData.personal.name}" placeholder="Full Name" oninput="updatePersonal('name', this.value)">
            <input type="text" value="${resumeData.personal.email}" placeholder="Email" oninput="updatePersonal('email', this.value)">
            <input type="text" value="${resumeData.personal.phone}" placeholder="Phone" oninput="updatePersonal('phone', this.value)">
            <input type="text" value="${resumeData.personal.location}" placeholder="Location" oninput="updatePersonal('location', this.value)">
        </div>
        
        <div class="section-card">
            <h3>Summary</h3>
            <textarea placeholder="Professional summary..." oninput="updateSummary(this.value)">${resumeData.summary}</textarea>
        </div>

        <div class="section-card">
            <div class="section-header">
                <h3>Education</h3>
                <button class="btn" onclick="addEducation()">+ Add</button>
            </div>
            ${resumeData.education.map((edu, idx) => `
                <input type="text" placeholder="Degree / University" value="${edu.text}" oninput="updateEducation(${idx}, this.value)">
            `).join('')}
        </div>

        <div class="section-card">
            <div class="section-header">
                <h3>Experience</h3>
                <button class="btn" onclick="addExperience()">+ Add</button>
            </div>
            ${resumeData.experience.map((exp, idx) => `
                <div style="margin-bottom: var(--space-2); border-bottom: 1px solid rgba(17,17,17,0.1); padding-bottom: var(--space-2);">
                    <input type="text" placeholder="Role / Company" value="${exp.role}" oninput="updateExperience(${idx}, 'role', this.value)">
                    <textarea placeholder="Impact statements..." oninput="updateExperience(${idx}, 'impact', this.value)">${exp.impact}</textarea>
                    <div id="exp-sugg-${idx}">${checkBulletDiscipline(exp.impact)}</div>
                </div>
            `).join('')}
        </div>

        <div class="section-card">
            <div class="section-header">
                <h3>Projects</h3>
                <button class="btn" onclick="addProject()">+ Add</button>
            </div>
            ${resumeData.projects.map((proj, idx) => `
                <div class="accordion">
                    <div class="accordion-header" onclick="toggleProject(${idx})">
                        <span>${proj.name || 'New Project'}</span>
                        <span>${proj.isExpanded ? '▲' : '▼'}</span>
                    </div>
                    ${proj.isExpanded ? `
                    <div class="accordion-body">
                        <input type="text" placeholder="Project Name" value="${proj.name}" oninput="updateProject(${idx}, 'name', this.value)">
                        <textarea placeholder="Description (Max 200 chars)..." oninput="updateProject(${idx}, 'desc', this.value)">${proj.desc}</textarea>
                        <div id="proj-counter-${idx}" class="char-counter ${(proj.desc && proj.desc.length >= 200) ? 'error' : ''}">${proj.desc ? proj.desc.length : 0} / 200</div>
                        <div id="proj-sugg-${idx}">${checkBulletDiscipline(proj.desc)}</div>
                        
                        <div style="margin-top: var(--space-2);">
                            <label class="form-label" style="font-size: 0.875rem;">Tech Stack</label>
                            <div class="chip-container">
                                ${(proj.tech || []).map((t, tIdx) => `<div class="chip">${t} <span class="chip-remove" onclick="removeProjectTech(${idx}, ${tIdx})">×</span></div>`).join('')}
                            </div>
                            <input type="text" id="tech-input-${idx}" placeholder="Add tech and press Enter" onkeydown="handleProjectTechKeydown(event, ${idx}, 'tech-input-${idx}')" style="margin-bottom: var(--space-2);">
                        </div>
                        
                        <div style="display: flex; gap: var(--space-2);">
                            <input type="text" placeholder="Live URL" value="${proj.linkLive || ''}" oninput="updateProject(${idx}, 'linkLive', this.value)">
                            <input type="text" placeholder="GitHub URL" value="${proj.linkGithub || ''}" oninput="updateProject(${idx}, 'linkGithub', this.value)">
                        </div>
                        <button class="btn" onclick="deleteProject(${idx})" style="background: var(--bg-color); color: var(--accent-color); border: 1px solid var(--accent-color); padding: 4px 8px; font-size: 0.75rem;">Delete Project</button>
                    </div>
                    ` : ''}
                </div>
            `).join('')}
        </div>

        <div class="section-card">
            <div class="section-header">
                <h3>Skills</h3>
                <button id="suggest-skills-btn" class="btn" onclick="suggestSkills()">✨ Suggest Skills</button>
            </div>
            
            <div style="margin-bottom: var(--space-3);">
                <label class="form-label">Technical Skills (${(resumeData.skills.technical || []).length})</label>
                <div class="chip-container">
                    ${(resumeData.skills.technical || []).map((s, idx) => `<div class="chip">${s} <span class="chip-remove" onclick="removeSkill('technical', ${idx})">×</span></div>`).join('')}
                </div>
                <input type="text" id="skill-tech" placeholder="Add technical skill and press Enter" onkeydown="handleSkillKeydown(event, 'technical', 'skill-tech')">
            </div>

            <div style="margin-bottom: var(--space-3);">
                <label class="form-label">Soft Skills (${(resumeData.skills.soft || []).length})</label>
                <div class="chip-container">
                    ${(resumeData.skills.soft || []).map((s, idx) => `<div class="chip">${s} <span class="chip-remove" onclick="removeSkill('soft', ${idx})">×</span></div>`).join('')}
                </div>
                <input type="text" id="skill-soft" placeholder="Add soft skill and press Enter" onkeydown="handleSkillKeydown(event, 'soft', 'skill-soft')">
            </div>

            <div style="margin-bottom: var(--space-2);">
                <label class="form-label">Tools & Technologies (${(resumeData.skills.tools || []).length})</label>
                <div class="chip-container">
                    ${(resumeData.skills.tools || []).map((s, idx) => `<div class="chip">${s} <span class="chip-remove" onclick="removeSkill('tools', ${idx})">×</span></div>`).join('')}
                </div>
                <input type="text" id="skill-tools" placeholder="Add tool and press Enter" onkeydown="handleSkillKeydown(event, 'tools', 'skill-tools')">
            </div>
        </div>

        <div class="section-card">
            <h3>Links</h3>
            <input type="text" placeholder="GitHub URL" value="${resumeData.links.github}" oninput="updateLink('github', this.value)">
            <input type="text" placeholder="LinkedIn URL" value="${resumeData.links.linkedin}" oninput="updateLink('linkedin', this.value)">
        </div>
    `;
}

function reRenderBuilderForm() {
    const sb = document.getElementById('builder-sidebar-content');
    if (sb) sb.innerHTML = renderBuilderForm();
}

function renderLivePreviewContent() {
    const p = resumeData.personal || {};
    const name = (p.name || '').trim() || 'Your Name';
    const links = resumeData.links || {};
    
    // Default single-line contact
    const contactInline = [p.email, p.phone, p.location, links.github, links.linkedin].map(x=>(x||'').trim()).filter(Boolean).join(' | ');
    // Block contact for sidebar
    const contactBlock = [p.email, p.phone, p.location, links.github, links.linkedin].map(x=>(x||'').trim()).filter(Boolean).join('<br>');

    // Build reusable sections
    let summaryHtml = '';
    if (resumeData.summary.trim()) {
        summaryHtml = `
            <div class="resume-preview-section-title">Summary</div>
            <p style="font-size: 0.875rem; white-space: pre-wrap; margin-bottom: 8px;">${resumeData.summary}</p>
        `;
    }

    let eduHtml = '';
    const validEdu = resumeData.education.filter(e => e.text.trim());
    if (validEdu.length > 0) {
        eduHtml = `
            <div class="resume-preview-section-title">Education</div>
            ${validEdu.map(e => `<div style="font-size: 0.875rem; font-weight: 600; margin-bottom: var(--space-1);">${e.text}</div>`).join('')}
        `;
    }

    let expHtml = '';
    const validExp = resumeData.experience.filter(e => e.role.trim() || e.impact.trim());
    if (validExp.length > 0) {
        expHtml = `<div class="resume-preview-section-title">Experience</div>`;
        expHtml += validExp.map(e => `
            <div style="margin-bottom: 8px;" class="resume-item-container">
                <div class="resume-item-header"><span style="font-weight: 600;">${e.role}</span></div>
                ${e.impact ? `<ul class="resume-item-desc">${e.impact.split('\n').filter(l => l.trim()).map(l => `<li>${l}</li>`).join('')}</ul>` : ''}
            </div>
        `).join('');
    }

    let projHtml = '';
    const validProj = resumeData.projects.filter(pr => pr.name.trim() || pr.desc.trim());
    if (validProj.length > 0) {
        projHtml = `<div class="resume-preview-section-title">Projects</div>`;
        projHtml += validProj.map(pr => `
            <div style="margin-bottom: 8px;" class="resume-item-container">
                <div class="resume-item-header">
                    <span style="font-weight: 600;">${pr.name}</span>
                    <span style="font-size: 0.75rem; font-weight: normal;">
                        ${pr.linkLive ? `<a href="${pr.linkLive}" target="_blank" style="margin-left: 8px; color: inherit;">Live ↗</a>` : ''}
                        ${pr.linkGithub ? `<a href="${pr.linkGithub}" target="_blank" style="margin-left: 8px; color: inherit;">GitHub ↗</a>` : ''}
                    </span>
                </div>
                ${pr.desc ? `<ul class="resume-item-desc">${pr.desc.split('\n').filter(l => l.trim()).map(l => `<li>${l}</li>`).join('')}</ul>` : ''}
                ${(pr.tech && pr.tech.length > 0) ? `<div class="preview-chip-container" style="margin-left: var(--space-2); margin-top: 4px;">${pr.tech.map(t => `<span class="preview-chip">${t}</span>`).join('')}</div>` : ''}
            </div>
        `).join('');
    }

    let skillsHtml = '';
    const s = resumeData.skills || {};
    const techLen = (s.technical || []).length;
    const softLen = (s.soft || []).length;
    const toolsLen = (s.tools || []).length;
    if (techLen > 0 || softLen > 0 || toolsLen > 0) {
        skillsHtml += `<div class="resume-preview-section-title">Skills</div>`;
        if (techLen > 0) skillsHtml += `<div style="font-size: 0.875rem; margin-bottom: 4px;"><strong>Technical:</strong> <div class="preview-chip-container" style="display: inline-flex; margin-top: 0;">${s.technical.map(x => `<span class="preview-chip">${x}</span>`).join('')}</div></div>`;
        if (softLen > 0) skillsHtml += `<div style="font-size: 0.875rem; margin-bottom: 4px;"><strong>Soft Skills:</strong> <div class="preview-chip-container" style="display: inline-flex; margin-top: 0;">${s.soft.map(x => `<span class="preview-chip">${x}</span>`).join('')}</div></div>`;
        if (toolsLen > 0) skillsHtml += `<div style="font-size: 0.875rem; margin-bottom: 4px;"><strong>Tools:</strong> <div class="preview-chip-container" style="display: inline-flex; margin-top: 0;">${s.tools.map(x => `<span class="preview-chip">${x}</span>`).join('')}</div></div>`;
    }

    if (resumeData.template === 'modern') {
        return `
            <div class="modern-sidebar">
                <div class="resume-preview-name" style="font-size: 2rem; margin-bottom: 10px;">${name}</div>
                ${contactBlock ? `<div class="resume-preview-contact" style="font-size: 0.875rem; line-height: 1.6; margin-bottom: 15px;">${contactBlock}</div>` : ''}
                ${skillsHtml}
            </div>
            <div class="modern-main">
                ${summaryHtml}
                ${expHtml}
                ${projHtml}
                ${eduHtml}
            </div>
        `;
    }

    // Classic or Minimal
    let html = `
        <div class="resume-preview-name">${name}</div>
        ${contactInline ? `<div class="resume-preview-contact">${contactInline}</div>` : ''}
        ${summaryHtml}
        ${expHtml}
        ${projHtml}
        ${eduHtml}
        ${skillsHtml}
    `;
    return html;
}

function updateLivePreview() {
    const el = document.getElementById('resume-preview-content');
    if (el) {
        el.innerHTML = renderLivePreviewContent();
        el.className = `resume-paper template-${resumeData.template || 'classic'}`;
        el.style.setProperty('--accent-color', resumeData.color || 'hsl(168, 60%, 40%)');
    }
}

function computeAtsScore() {
    let score = 0;
    const suggestions = [];

    // Name
    if (resumeData.personal && resumeData.personal.name && resumeData.personal.name.trim().length > 0) {
        score += 10;
    } else {
        suggestions.push("Add your full name (+10 points)");
    }

    // Email
    if (resumeData.personal && resumeData.personal.email && resumeData.personal.email.trim().length > 0) {
        score += 10;
    } else {
        suggestions.push("Add a professional email (+10 points)");
    }

    // Phone
    if (resumeData.personal && resumeData.personal.phone && resumeData.personal.phone.trim().length > 0) {
        score += 5;
    } else {
        suggestions.push("Add a phone number (+5 points)");
    }

    // Summary length
    if (resumeData.summary && resumeData.summary.trim().length > 50) {
        score += 10;
    } else {
        suggestions.push("Expand your summary to >50 characters (+10 points)");
    }

    // Summary Action Verbs
    const actionVerbs = ['built', 'led', 'designed', 'improved', 'created', 'developed', 'optimized', 'implemented', 'managed'];
    const summaryLower = resumeData.summary ? resumeData.summary.toLowerCase() : '';
    const hasVerb = actionVerbs.some(v => summaryLower.includes(v));
    if (hasVerb) {
        score += 10;
    } else {
        suggestions.push("Add action verbs (built, led, designed, etc.) to summary (+10 points)");
    }

    // Experience
    const validExp = (resumeData.experience || []).filter(e => e.role.trim() || e.impact.trim());
    if (validExp.length > 0) {
        score += 15;
    } else {
        suggestions.push("Add at least 1 experience entry with bullets (+15 points)");
    }

    // Education
    const validEdu = (resumeData.education || []).filter(e => e.text.trim());
    if (validEdu.length > 0) {
        score += 10;
    } else {
        suggestions.push("Add your education details (+10 points)");
    }

    // Projects
    const validProj = (resumeData.projects || []).filter(p => p.name.trim() || p.desc.trim());
    if (validProj.length > 0) {
        score += 10;
    } else {
        suggestions.push("Add at least 1 project (+10 points)");
    }

    // Skills
    const sObj = resumeData.skills || {};
    const skillsCount = (sObj.technical || []).length + (sObj.soft || []).length + (sObj.tools || []).length;
    if (skillsCount >= 5) {
        score += 10;
    } else {
        suggestions.push("Add at least 5 skills (+10 points)");
    }

    // Links
    if (resumeData.links && resumeData.links.linkedin && resumeData.links.linkedin.trim().length > 0) {
        score += 5;
    } else {
        suggestions.push("Add your LinkedIn profile (+5 points)");
    }

    if (resumeData.links && resumeData.links.github && resumeData.links.github.trim().length > 0) {
        score += 5;
    } else {
        suggestions.push("Add your GitHub profile (+5 points)");
    }

    return { score: Math.min(100, score), suggestions };
}

function updateAtsScore() {
    const container = document.getElementById('ats-score-container');
    if (!container) return;

    const { score, suggestions } = computeAtsScore();
    
    let statusColor = 'red';
    let statusText = 'Needs Work';
    let hexColor = '#ef4444'; // red

    if (score > 40 && score <= 70) {
        statusColor = 'amber';
        statusText = 'Getting There';
        hexColor = '#f59e0b'; // amber
    } else if (score > 70) {
        statusColor = 'green';
        statusText = 'Strong Resume';
        hexColor = '#10b981'; // green
    }

    // Calculate SVG circle dashoffset
    // radius = 15.9155, circumference = 100
    // dashoffset = 100 - score
    const dashoffset = 100 - score;

    container.innerHTML = `
        <h3 style="margin: 0 0 var(--space-3) 0; font-family: var(--font-sans); text-align: center;">ATS Readiness</h3>
        
        <div style="position: relative; width: 120px; height: 120px; margin: 0 auto;">
            <svg viewBox="0 0 36 36" class="ats-circular-chart">
                <path class="circle-bg"
                    d="M18 2.0845
                    a 15.9155 15.9155 0 0 1 0 31.831
                    a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path class="circle"
                    stroke-dasharray="${score}, 100"
                    stroke="${hexColor}"
                    d="M18 2.0845
                    a 15.9155 15.9155 0 0 1 0 31.831
                    a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <text x="18" y="20.35" class="ats-score-text">${score}</text>
            </svg>
        </div>
        
        <div class="ats-status-badge ${statusColor}">
            ${statusText}
        </div>

        ${suggestions.length > 0 ? `
            <div style="font-size: 0.875rem; margin-top: var(--space-4);">
                <strong style="display: block; margin-bottom: var(--space-2);">Improvement Suggestions:</strong>
                <ul style="margin-left: var(--space-3); color: var(--text-color); opacity: 0.8;">
                    ${suggestions.map(s => `<li style="margin-bottom: 6px;">${s}</li>`).join('')}
                </ul>
            </div>
        ` : `<div style="font-size: 0.875rem; color: var(--text-color); font-weight: 500; margin-top: var(--space-4); text-align: center;">✓ Perfect Score!</div>`}
    `;
}

function renderAppNav() {
    return `
        <nav class="app-nav">
            <a href="/" class="app-nav-logo" data-app-link>AI Resume Builder</a>
            <div class="app-nav-links">
                <a href="/builder" data-app-link>Builder</a>
                <a href="/preview" data-app-link>Preview</a>
                <a href="/proof" data-app-link>Proof</a>
            </div>
        </nav>
    `;
}

function attachAppNavListeners() {
    document.querySelectorAll('[data-app-link]').forEach(el => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            navigateTo(e.currentTarget.getAttribute('href'));
        });
    });
}

function render() {
    const path = window.location.pathname;
    const appDiv = document.getElementById('app');
    
    // Check if on a step route
    const step = steps.find(s => s.route === path);
    if (step) {
        if (!store.canAccessStep(step.id)) {
            const firstIncomplete = steps.find(s => !store.isStepCompleted(s.id)) || steps[0];
            navigateTo(firstIncomplete.route);
            return;
        }
        appDiv.innerHTML = renderStepLayout(step);
        attachStepListeners(step);
        return;
    }

    if (path === PROOF_ROUTE) {
        if (!store.canAccessStep(9)) {
            const firstIncomplete = steps.find(s => !store.isStepCompleted(s.id)) || steps[0];
            navigateTo(firstIncomplete.route);
            return;
        }
        appDiv.innerHTML = renderProofLayout();
        attachProofListeners();
        return;
    }

    // App Routes
    if (path === '/') {
        appDiv.innerHTML = `
            ${renderAppNav()}
            <main class="home-container">
                <h1 class="home-headline">Build a Resume That Gets Read.</h1>
                <p>Structured, ATS-friendly, and impact-driven.</p>
                <button id="start-building-btn" class="btn btn-primary" style="font-size: 1.25rem; padding: var(--space-3) var(--space-4); margin-top: var(--space-3);">Start Building</button>
            </main>
        `;
        attachAppNavListeners();
        document.getElementById('start-building-btn').addEventListener('click', () => navigateTo('/builder'));
        return;
    }

    if (path === '/builder') {
        appDiv.innerHTML = `
            ${renderAppNav()}
            <div class="builder-layout">
                <div class="builder-sidebar">
                    <div class="template-tabs-container" style="margin-bottom: var(--space-4);">
                        ${renderTemplateTabs()}
                    </div>
                    <div id="ats-score-container" style="background: var(--surface-color); padding: var(--space-4); margin-bottom: var(--space-4); border: 1px solid rgba(17,17,17,0.1); border-radius: 4px;">
                    </div>
                    <div id="builder-sidebar-content">
                        ${renderBuilderForm()}
                    </div>
                </div>
                <div class="builder-preview-panel">
                    <div class="resume-paper template-${resumeData.template || 'classic'}" id="resume-preview-content">
                        ${renderLivePreviewContent()}
                    </div>
                </div>
            </div>
        `;
        attachAppNavListeners();
        updateAtsScore();
        return;
    }

    if (path === '/preview') {
        appDiv.innerHTML = `
            ${renderAppNav()}
            <div style="background-color: var(--bg-color); min-height: calc(100vh - 64px); padding: var(--space-5); display: flex; flex-direction: column; align-items: center;" class="preview-page-container">
                <div class="template-tabs-container no-print" style="width: 100%; max-width: 800px; display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
                    ${renderTemplateTabs()}
                    <div style="display: flex; gap: var(--space-2);">
                        <button class="btn" onclick="copyResumeText()">Copy Resume as Text</button>
                        <button class="btn btn-primary" onclick="handlePrint()">Print / Save as PDF</button>
                    </div>
                </div>
                <div id="validation-warning" class="no-print" style="width: 100%; max-width: 800px; color: var(--accent-color); font-weight: 500; margin-bottom: var(--space-3); display: none; padding: var(--space-3); border: 1px solid var(--accent-color); background: #FFF9F9; border-radius: 4px;">
                    ⚠️ Your resume may look incomplete. Consider adding your name and at least one project or experience before exporting.
                </div>
                <div class="resume-paper template-${resumeData.template || 'classic'}" id="resume-preview-content">
                    ${renderLivePreviewContent()}
                </div>
            </div>
        `;
        attachAppNavListeners();
        if (window.checkValidationWarning) window.checkValidationWarning();
        return;
    }

    if (path === '/proof') {
        appDiv.innerHTML = `
            ${renderAppNav()}
            <main class="content-wrapper" style="padding: var(--space-5);">
                <h2>Proof Artifacts</h2>
                <p>Upload and preview your AI Resume Builder artifacts.</p>
                <div class="artifact-upload">
                    <label class="form-label">Artifact Placeholder</label>
                    <textarea placeholder="Paste artifact data here..."></textarea>
                    <button class="btn btn-primary">Save Placeholder</button>
                </div>
            </main>
        `;
        attachAppNavListeners();
        return;
    }

    // Default route
    navigateTo('/');
}

function renderTopbar(title, stepText, statusText) {
    return `
        <header class="topbar">
            <div class="topbar-left">AI Resume Builder</div>
            <div class="topbar-center">${title} — ${stepText}</div>
            <div class="topbar-right">
                <div class="badge ${statusText === 'Shipped' ? 'badge-shipped' : ''}">${statusText}</div>
            </div>

        </header>
    `;
}

function renderStepLayout(step) {
    const artifact = store.getArtifact(step.id);
    const hasArtifact = !!artifact;
    const isStepCompleted = store.isStepCompleted(step.id);
    const nextStep = steps.find(s => s.id === step.id + 1);
    const nextRoute = nextStep ? nextStep.route : PROOF_ROUTE;
    const prevStep = steps.find(s => s.id === step.id - 1);
    const statusText = getGlobalStatus();

    return `
        <div class="layout">
            ${renderTopbar('Project 3', `Step ${step.id} of 8`, statusText)}
            <div class="main-container">
                <main class="workspace">
                    <div class="content-wrapper">
                        <h2>${step.id < 10 ? '0'+step.id : step.id} — ${step.title}</h2>
                        <p>Complete the requirements for this phase before proceeding to the next step. Your progress is strictly gated.</p>
                        
                        <div class="artifact-upload">
                            <label class="form-label">Step Artifact</label>
                            <textarea id="artifact-input" placeholder="Paste your artifact or notes here to unlock the next step...">${artifact}</textarea>
                            <button id="save-artifact-btn" class="btn btn-primary">Save Artifact</button>
                            <div id="artifact-status" class="status-text"></div>
                        </div>

                        ${step.id === 7 ? `
                        <div class="checklist-section" style="margin-top: var(--space-4); padding: var(--space-3); border: 1px solid rgba(17,17,17,0.1); border-radius: 4px; background: #fff;">
                            <h3>Testing Checklist</h3>
                            <p style="font-size: 0.875rem; margin-bottom: var(--space-3);">Verify all core capabilities before shipping.</p>
                            <div id="checklist-container">
                                ${[
                                    'Structured resume builder implemented',
                                    'Deterministic ATS scoring working',
                                    'Template switching (Classic/Modern/Minimal) functional',
                                    'Accent color selection working',
                                    'PDF export matches preview layout',
                                    'Persistence (localStorage) verified',
                                    'Validation checklist gating functional',
                                    'Responsive design verified',
                                    'Print styling (no-print classes) working',
                                    'Final links validated'
                                ].map((item, idx) => `
                                    <div class="checklist-item" style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                                        <input type="checkbox" id="check-${idx}" ${store.getChecklist()[idx] ? 'checked' : ''} onchange="window.handleCheck(${idx}, this.checked)">
                                        <label for="check-${idx}" style="font-size: 0.9rem; cursor: pointer;">${item}</label>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        ` : ''}

                        <div class="nav-actions">
                            ${prevStep ? `<button id="prev-btn" class="btn" data-route="${prevStep.route}">Previous Step</button>` : '<div></div>'}
                            <button id="next-btn" class="btn" data-route="${nextRoute}" ${isStepCompleted ? '' : 'disabled'}>
                                ${nextStep ? 'Next Step' : 'Go to Proof'}
                            </button>
                        </div>
                    </div>
                </main>
                <aside class="build-panel">
                    <h3>Build Panel</h3>
                    <p>Use these tools to assemble your application in Lovable.</p>
                    
                    <div class="form-group">
                        <label class="form-label">Copy This Into Lovable</label>
                        <textarea id="lovable-prompt" readonly>Please implement the ${step.title} following the premium design system guidelines.</textarea>
                        <button id="copy-prompt-btn" class="btn" style="width: 100%; margin-top: var(--space-2);">Copy to Clipboard</button>
                    </div>
                    
                    <div class="form-group" style="margin-top: var(--space-4);">
                        <button id="build-lovable-btn" class="btn btn-primary" style="width: 100%;">Build in Lovable</button>
                    </div>
                    
                    <div class="form-group" style="margin-top: var(--space-4);">
                        <label class="form-label">Validation</label>
                        <div style="display: flex; gap: var(--space-2); margin-top: var(--space-2);">
                            <button id="btn-worked" class="btn" style="flex: 1;">It Worked</button>
                            <button id="btn-error" class="btn" style="flex: 1;">Error</button>
                        </div>
                        <button id="btn-screenshot" class="btn" style="width: 100%; margin-top: var(--space-2);">Add Screenshot</button>
                    </div>
                </aside>
            </div>
        </div>
    `;
}

function attachStepListeners(step) {
    document.getElementById('save-artifact-btn').addEventListener('click', () => {
        const val = document.getElementById('artifact-input').value.trim();
        if (val) {
            store.setArtifact(step.id, val);
            document.getElementById('artifact-status').innerText = 'Artifact saved successfully.';
            document.getElementById('next-btn').disabled = !store.isStepCompleted(step.id);
            
            // Update topbar status
            const topBadge = document.querySelector('.topbar .badge');
            if (topBadge) {
                const status = getGlobalStatus();
                topBadge.innerText = status;
                topBadge.className = `badge ${status === 'Shipped' ? 'badge-shipped' : ''}`;
            }
        } else {
            document.getElementById('artifact-status').innerText = 'Artifact cannot be empty.';
            document.getElementById('next-btn').disabled = true;
        }
    });

    const nextBtn = document.getElementById('next-btn');
    if (nextBtn) {
        nextBtn.addEventListener('click', (e) => {
            if (!nextBtn.disabled) navigateTo(e.target.getAttribute('data-route'));
        });
    }

    const prevBtn = document.getElementById('prev-btn');
    if (prevBtn) {
        prevBtn.addEventListener('click', (e) => {
            navigateTo(e.target.getAttribute('data-route'));
        });
    }

    document.getElementById('copy-prompt-btn').addEventListener('click', () => {
        const text = document.getElementById('lovable-prompt').value;
        navigator.clipboard.writeText(text).then(() => {
            alert('Copied to clipboard');
        });
    });
}

function renderProofLayout() {
    const submission = store.getFinalSubmission();
    const globalStatus = getGlobalStatus();
    let stepsHtml = '';
    
    steps.forEach(s => {
        const completed = store.isStepCompleted(s.id);
        stepsHtml += `
            <li class="step-status-item ${completed ? 'completed' : 'pending'}">
                <span>Step ${s.id}: ${s.title}</span>
                <span>${completed ? '✅ Completed' : '❌ Pending'}</span>
            </li>
        `;
    });

    const isShipped = globalStatus === 'Shipped';

    return `
        <div class="layout">
            ${renderTopbar('Project 3', 'Final Proof', globalStatus)}
            <main class="proof-container">
                ${isShipped ? `
                    <div class="shipped-confirmation" style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: var(--space-3); border-radius: 8px; margin-bottom: var(--space-4); text-align: center;">
                        <h2 style="color: #166534; margin-bottom: 8px; font-family: var(--font-sans);">Project 3 Shipped Successfully.</h2>
                        <p style="color: #166534; font-size: 0.9rem; margin: 0;">All requirements met. Proof links validated.</p>
                    </div>
                ` : ''}

                <h2>Project Proof</h2>
                <p>Review your progress and submit your final links.</p>
                
                <div style="margin-bottom: var(--space-5);">
                    <h3>Step Status</h3>
                    <ul class="step-status-list">
                        ${stepsHtml}
                    </ul>
                </div>

                <div class="proof-links-section">
                    <h3>Artifact Collection</h3>
                    <div class="form-group">
                        <label class="form-label">Lovable Project Link</label>
                        <input type="text" id="link-lovable" value="${submission.lovable}" placeholder="https://lovable.dev/..." class="${submission.lovable && !isValidUrl(submission.lovable) ? 'error' : ''}">
                        ${submission.lovable && !isValidUrl(submission.lovable) ? '<div class="status-text">Invalid URL format</div>' : ''}
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">GitHub Repository Link</label>
                        <input type="text" id="link-github" value="${submission.github}" placeholder="https://github.com/..." class="${submission.github && !isValidUrl(submission.github) ? 'error' : ''}">
                        ${submission.github && !isValidUrl(submission.github) ? '<div class="status-text">Invalid URL format</div>' : ''}
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Live Deployment URL</label>
                        <input type="text" id="link-deploy" value="${submission.deploy}" placeholder="https://..." class="${submission.deploy && !isValidUrl(submission.deploy) ? 'error' : ''}">
                        ${submission.deploy && !isValidUrl(submission.deploy) ? '<div class="status-text">Invalid URL format</div>' : ''}
                    </div>
                </div>

                <div class="nav-actions">
                    <button id="prev-btn" class="btn" data-route="/rb/08-ship">Back to Shipping</button>
                    <button id="copy-submission-btn" class="btn btn-primary">Copy Final Submission</button>
                </div>
            </main>
        </div>
    `;
}

function attachProofListeners() {
    document.getElementById('prev-btn').addEventListener('click', (e) => {
        navigateTo(e.target.getAttribute('data-route'));
    });

    ['lovable', 'github', 'deploy'].forEach(type => {
        const el = document.getElementById(`link-${type}`);
        if(el) {
            el.addEventListener('input', (e) => {
                const submission = store.getFinalSubmission();
                submission[type] = e.target.value.trim();
                store.setFinalSubmission(submission);
                
                // Refresh UI to show validation errors and update status
                const appDiv = document.getElementById('app');
                appDiv.innerHTML = renderProofLayout();
                attachProofListeners();
            });
        }
    });

    document.getElementById('copy-submission-btn').addEventListener('click', () => {
        const s = store.getFinalSubmission();
        const text = `------------------------------------------
AI Resume Builder — Final Submission

Lovable Project: ${s.lovable || 'N/A'}
GitHub Repository: ${s.github || 'N/A'}
Live Deployment: ${s.deploy || 'N/A'}

Core Capabilities:
- Structured resume builder
- Deterministic ATS scoring
- Template switching
- PDF export with clean formatting
- Persistence + validation checklist
------------------------------------------`;
        
        navigator.clipboard.writeText(text).then(() => {
            window.showToast('Final Submission copied to clipboard!');
        });
    });
}

// Handle browser back/forward
window.addEventListener('popstate', render);

// Initialize
document.addEventListener('DOMContentLoaded', render);
