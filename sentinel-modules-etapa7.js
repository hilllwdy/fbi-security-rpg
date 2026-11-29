const EVIDENCE_BUCKET = "portal-evidence";

// Áreas externas: cada uma tem a própria aba de Login e de Cadastro.
const EXTERNAL_AREAS = {
    citizen:    { label: "Cidadão",  area: "Área do Cidadão" },
    lawyer:     { label: "Advogado", area: "Área do Advogado (Defesa)" },
    prosecutor: { label: "Promotor", area: "Área do Promotor (Ministério Público)" },
    judge:      { label: "Juiz",     area: "Área do Juiz (Judiciário)" }
};

let activityCategoriesCache = [];
let myActivitiesCache = [];
let commandActivitiesCache = [];
let citizenOccurrencesCache = [];

function initSentinelSystem() {
    injectExternalAuthForms();
    injectDedicatedTabsAndPanels();
    bindStrictTabIsolation();
}

function isCommandAuthority() {
    if (!currentUserProfile) return false;
    return isAgentAccount() && Boolean(currentUserProfile.is_creator || currentUserProfile.is_division_director);
}

function isAgentAccount(profile = currentUserProfile) {
    if (!profile) return false;
    return (profile.account_type || "agent") === "agent" && !profile.banned;
}

function accountTypeLabel(type) {
    return EXTERNAL_AREAS[type]?.label || "Agente";
}

// ----------------------------------------------------------------------------
// 1. LOGIN E CADASTRO SEPARADOS POR ÁREA
// ----------------------------------------------------------------------------
function injectExternalAuthForms() {
    const host = document.getElementById("external-auth");
    if (!host) return;

    const input = "w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none";
    const label = "block text-[11px] font-mono-tech text-slate-400 uppercase mb-1";
    const field = (id, text, attrs) => `
        <div>
            <label for="${id}" class="${label}">${text}</label>
            <input id="${id}" required ${attrs} class="${input}">
        </div>`;

    host.innerHTML = Object.entries(EXTERNAL_AREAS).map(([type, cfg]) => `
        <section id="area-${type}" class="hidden space-y-4">
            <p class="text-center text-xs font-mono-tech text-amber-300 uppercase">${cfg.area}</p>
            <div class="grid grid-cols-2 gap-1 bg-slate-950/90 p-1 rounded-xl border border-slate-800 text-xs font-mono-tech">
                <button type="button" data-ext-tab="login" onclick="switchExternalTab('${type}', 'login')" class="py-2 rounded-lg accent-btn text-white font-semibold">LOGIN</button>
                <button type="button" data-ext-tab="register" onclick="switchExternalTab('${type}', 'register')" class="py-2 rounded-lg text-slate-400">CADASTRO</button>
            </div>

            <form data-ext-form="login" onsubmit="handleExternalLogin(event, '${type}')" class="space-y-3">
                ${field(`${type}-login-email`, "E-mail", 'type="email" autocomplete="username"')}
                ${field(`${type}-login-password`, "Senha", 'type="password" autocomplete="current-password"')}
                <button type="submit" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-sm">ENTRAR COMO ${cfg.label.toUpperCase()}</button>
            </form>

            <form data-ext-form="register" onsubmit="handleExternalRegister(event, '${type}')" class="hidden space-y-3">
                ${field(`${type}-reg-name`, "Nome completo", 'type="text"')}
                ${field(`${type}-reg-username`, "Nome de usuário (@)", 'type="text"')}
                ${field(`${type}-reg-email`, "E-mail", 'type="email"')}
                ${field(`${type}-reg-password`, "Senha (mínimo 6 caracteres)", 'type="password" minlength="6" autocomplete="new-password"')}
                <button type="submit" class="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-xl text-sm">CADASTRAR ${cfg.label.toUpperCase()}</button>
            </form>
        </section>
    `).join("");
}

window.switchAuthArea = function(area) {
    document.getElementById("agent-auth").classList.toggle("hidden", area !== "agent");
    Object.keys(EXTERNAL_AREAS).forEach(type => {
        document.getElementById(`area-${type}`)?.classList.toggle("hidden", type !== area);
    });
    document.querySelectorAll("[data-auth-area]").forEach(btn => {
        const active = btn.dataset.authArea === area;
        btn.classList.toggle("bg-blue-600", active);
        btn.classList.toggle("text-white", active);
        btn.classList.toggle("font-bold", active);
        btn.classList.toggle("text-slate-300", !active);
    });
};

window.switchExternalTab = function(type, tab) {
    const section = document.getElementById(`area-${type}`);
    section.querySelectorAll("[data-ext-form]").forEach(f => f.classList.toggle("hidden", f.dataset.extForm !== tab));
    section.querySelectorAll("[data-ext-tab]").forEach(b => {
        const active = b.dataset.extTab === tab;
        b.classList.toggle("accent-btn", active);
        b.classList.toggle("text-white", active);
        b.classList.toggle("font-semibold", active);
        b.classList.toggle("text-slate-400", !active);
    });
};

// Confere se a conta autenticada pertence à área escolhida. Se não, encerra a sessão.
async function ensureAccountArea(authUser, expectedType) {
    const { data, error } = await sbClient
        .from("profiles")
        .select("account_type")
        .eq("id", authUser.id)
        .single();

    if (error || !data) {
        await sbClient.auth.signOut();
        showToast(`Não foi possível ler o perfil: ${error?.message || "perfil não encontrado"}`);
        return false;
    }

    const realType = data.account_type || "agent";
    if (realType !== expectedType) {
        await sbClient.auth.signOut();
        showToast(`Esta conta é de ${accountTypeLabel(realType)}. Use a aba correspondente.`);
        return false;
    }
    return true;
}

window.handleExternalLogin = async function(e, type) {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
        const email = document.getElementById(`${type}-login-email`).value.trim().toLowerCase();
        const password = document.getElementById(`${type}-login-password`).value;

        const { data, error } = await sbClient.auth.signInWithPassword({ email, password });
        if (error || !data.user) {
            showToast(`Falha na autenticação: ${error?.message || "e-mail ou senha incorretos"}`);
            return;
        }
        if (!(await ensureAccountArea(data.user, type))) return;

        e.target.reset();
        await hydrateAuthenticatedSession(data.user);
    } finally {
        btn.disabled = false;
    }
};

window.handleExternalRegister = async function(e, type) {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
        const value = id => document.getElementById(`${type}-reg-${id}`).value;
        const name = value("name").trim();
        const username = value("username").trim().replace(/^@/, "").toLowerCase();
        const email = value("email").trim().toLowerCase();
        const password = value("password");

        if (!/^[a-z0-9._-]{3,24}$/.test(username)) {
            showToast("Use um @usuário de 3 a 24 caracteres (letras, números, ponto, _ ou -).");
            return;
        }
        const { data: existing } = await sbClient.from("profiles").select("id").eq("username", username).maybeSingle();
        if (existing) {
            showToast("Este nome de usuário (@) já está em uso.");
            return;
        }

        // O perfil é criado pelo gatilho do banco (supabase_atualizacao.sql)
        // a partir destes dados, já com o tipo de conta correto.
        const { data, error } = await sbClient.auth.signUp({
            email,
            password,
            options: { data: { name, username, account_type: type } }
        });
        if (error) {
            showToast(`Falha no cadastro: ${error.message}`);
            return;
        }

        form.reset();
        if (data.session) {
            if (!(await ensureAccountArea(data.user, type))) return;
            await hydrateAuthenticatedSession(data.user);
            showToast(`Cadastro de ${accountTypeLabel(type)} concluído!`);
        } else {
            switchExternalTab(type, "login");
            document.getElementById(`${type}-login-email`).value = email;
            showToast("Cadastro recebido. Confirme seu e-mail e depois faça login nesta aba.");
        }
    } finally {
        btn.disabled = false;
    }
};

// Mostra no menu somente o que o tipo de conta pode usar.
function applyAccessByAccountType() {
    const isAg = isAgentAccount();
    ["nav-dossiers", "nav-occurrences", "nav-fbidocs", "nav-arsenal", "nav-chat", "nav-comms", "nav-productivity"].forEach(id => {
        document.getElementById(id)?.classList.toggle("hidden", !isAg);
    });
}

// ----------------------------------------------------------------------------
// 2. ISOLAMENTO ESTRITO DE ABAS (SEM VAZAR PARA ARSENAL, CHAT, FOLHA ETC.)
// ----------------------------------------------------------------------------
function getAllPanels() {
    // Somente painéis internos: o seletor antigo também escondia as abas de login (tab-*).
    return Array.from(document.querySelectorAll("#app-screen main[id^='workspace-']"));
}

function showSinglePanel(targetId) {
    getAllPanels().forEach(panel => {
        if (panel.id === targetId) {
            panel.classList.remove("hidden");
        } else {
            panel.classList.add("hidden");
        }
    });
}

function bindStrictTabIsolation() {
    document.addEventListener("click", (ev) => {
        const btn = ev.target.closest("aside nav button, [id^='nav-']");
        if (!btn || !btn.id) return;

        const customPanelMap = {
            "nav-productivity": "workspace-productivity",
            "nav-citizen-occurrences": "workspace-citizen-occurrences",
            "nav-defense-portal": "workspace-defense-portal",
            "nav-prosecutor-portal": "workspace-prosecutor-portal",
            "nav-judge-portal": "workspace-judge-portal"
        };

        if (customPanelMap[btn.id]) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            openCustomTab(customPanelMap[btn.id]);
            return;
        }

        // Em abas nativas (arsenal, chat, support, adm, leader etc.), esconde os painéis extras
        setTimeout(() => {
            Object.values(customPanelMap).forEach(pid => {
                const p = document.getElementById(pid);
                if (p) p.classList.add("hidden");
            });
            if (btn.id.includes("support") && typeof window.loadSupportTickets === "function") {
                window.loadSupportTickets();
            }
        }, 0);
    }, true);
}

window.openCustomTab = async function(panelId) {
    showSinglePanel(panelId);
    if (panelId === "workspace-productivity") await loadProductivityArea();
    if (panelId === "workspace-citizen-occurrences") await loadOccurrencesArea();
    if (typeof lucide !== "undefined") lucide.createIcons();
};

// ----------------------------------------------------------------------------
// 3. ABAS DEDICADAS: PRODUTIVIDADE & BOLETINS DE OCORRÊNCIA
// ----------------------------------------------------------------------------
function injectDedicatedTabsAndPanels() {
    const sidebarNav = document.querySelector("aside nav");
    const appContainer = document.querySelector("#app-screen > div.flex-1") || document.getElementById("app-screen");
    if (!sidebarNav || !appContainer || document.getElementById("nav-productivity")) return;

    sidebarNav.insertAdjacentHTML("beforeend", `
        <button type="button" id="nav-productivity"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="trending-up" class="w-4 h-4 shrink-0 text-amber-400"></i> <span>PRODUTIVIDADE</span>
        </button>
        <button type="button" id="nav-citizen-occurrences"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-blue-300 hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="file-warning" class="w-4 h-4 shrink-0 text-blue-400"></i> <span>BOLETINS DE OCORRÊNCIA</span>
        </button>
    `);

    appContainer.insertAdjacentHTML("beforeend", `
        <!-- ABA: PRODUTIVIDADE (REP & SALÁRIO) -->
        <main id="workspace-productivity" class="hidden flex-1 w-full p-4 sm:p-6 space-y-6">
            <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div class="glass-panel rounded-2xl p-4 border border-amber-500/40">
                    <span class="text-[10px] font-mono-tech text-amber-400 uppercase">Reputação (REP)</span>
                    <span id="prod-kpi-rep" class="text-2xl font-bold text-white font-mono-tech block mt-1">0 REP</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-slate-800">
                    <span class="text-[10px] font-mono-tech text-blue-400 uppercase">Salário-Base</span>
                    <span id="prod-kpi-base" class="text-2xl font-bold text-white font-mono-tech block mt-1">R$ 0,00</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-slate-800">
                    <span class="text-[10px] font-mono-tech text-emerald-400 uppercase">Ganhos por Atividades</span>
                    <span id="prod-kpi-bonus" class="text-2xl font-bold text-emerald-300 font-mono-tech block mt-1">+ R$ 0,00</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-emerald-500/50 bg-emerald-950/20">
                    <span class="text-[10px] font-mono-tech text-emerald-300 uppercase">Total Calculado</span>
                    <span id="prod-kpi-total" class="text-2xl font-bold text-white font-mono-tech block mt-1">R$ 0,00</span>
                </div>
            </section>

            <!-- Tabela de referência em tempo real quanto vale cada item -->
            <section class="glass-panel rounded-2xl p-4 border border-slate-800 space-y-2">
                <h3 class="text-xs font-mono-tech text-amber-300 uppercase font-bold">
                    Tabela em Tempo Real: Valor de Cada Item (REP & Acréscimo)
                </h3>
                <div id="prod-live-values-table" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs"></div>
            </section>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <!-- Membros/Agentes apenas adicionam o que fizeram e veem em tempo real quanto vale -->
                <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-3 h-fit">
                    <h3 class="text-sm font-bold text-white uppercase">Registrar Atividade Realizada</h3>
                    <form onsubmit="handleMemberAddActivity(event)" class="space-y-3">
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Categoria do Item</label>
                            <select id="prod-cat-select" onchange="renderSelectedItemLiveValue()" required
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></select>
                        </div>
                        <div id="prod-selected-item-badge" class="bg-slate-950 border border-blue-500/30 rounded-xl px-3 py-2 text-xs font-mono-tech text-blue-300">
                            Valor deste item: -- REP | +R$ 0,00
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Título / Resumo</label>
                            <input type="text" id="prod-act-title" required class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">O que foi feito</label>
                            <textarea id="prod-act-desc" rows="3" required class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-amber-300 uppercase mb-1">Comprovante (PNG ou JPG)</label>
                            <input type="file" id="prod-act-file" required accept="image/png,image/jpeg"
                                class="w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-xl p-1.5">
                        </div>
                        <button type="submit" id="btn-prod-add" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">
                            ENVIAR PARA PRODUTIVIDADE
                        </button>
                    </form>
                </section>

                <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
                    <h3 class="text-sm font-bold text-white uppercase">Meus Registros na Produtividade</h3>
                    <div id="prod-my-list" class="space-y-2.5 max-h-[520px] overflow-y-auto"></div>
                </section>
            </div>

            <!-- Exclusivo Admin Suprema e Líderes: alterar valores/REP e marcar como visto/aprovado -->
            <section id="prod-command-box" class="hidden grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                <div class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-amber-500/40 space-y-3">
                    <h3 class="text-sm font-bold text-amber-300 uppercase">
                        Conferência do Comando (Marcar como Visto & Calcular Ganho)
                    </h3>
                    <div id="prod-command-queue" class="space-y-3 max-h-[520px] overflow-y-auto"></div>
                </div>
                <div class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-emerald-500/30 space-y-3 h-fit">
                    <h3 class="text-xs font-mono-tech text-emerald-300 uppercase font-bold">
                        Alterar Valores de REP e Acréscimo (Admin Suprema & Líderes)
                    </h3>
                    <div id="prod-command-rules" class="space-y-2"></div>
                </div>
            </section>
        </main>

        <!-- ABA: BOLETINS DE OCORRÊNCIA -->
        <main id="workspace-citizen-occurrences" class="hidden flex-1 w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4 h-fit">
                <h2 class="text-sm font-bold text-white uppercase">Registrar Boletim de Ocorrência</h2>
                <form onsubmit="handleRegisterOccurrence(event)" class="space-y-3">
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Ocorrência (Obrigatório)</label>
                        <input type="text" id="bo-incident-type" required placeholder="Ex: Furto, Ameaça, Fraude, Perturbação..."
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Lugar Onde Foi Cometida (Obrigatório)</label>
                        <input type="text" id="bo-incident-location" required placeholder="Rua, bairro, ponto de referência ou local"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
                        <label class="flex items-center gap-2 text-xs text-amber-300 font-mono-tech cursor-pointer">
                            <input type="checkbox" id="bo-is-anonymous" onchange="toggleAnonymousOccurrenceFields()" class="rounded">
                            <span>Denúncia anônima (+)</span>
                        </label>
                        <div id="bo-identified-fields" class="space-y-2">
                            <input type="text" id="bo-reporter-name" placeholder="Nome completo da pessoa"
                                class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                            <input type="url" id="bo-community-url" placeholder="Link do perfil na comunidade (https://...)"
                                class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Relato dos Fatos</label>
                        <textarea id="bo-narrative" rows="3" required placeholder="Descreva o que aconteceu..."
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Anexos (Opcional)</label>
                        <input type="file" id="bo-files" multiple accept="image/*,.pdf"
                            class="w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-xl p-1.5">
                    </div>
                    <button type="submit" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">
                        REGISTRAR BOLETIM
                    </button>
                </form>
            </section>

            <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
                <div class="flex items-center justify-between">
                    <h2 class="text-sm font-bold text-white uppercase">Boletins Registrados (Acesso Restrito aos Agentes)</h2>
                    <button type="button" onclick="loadOccurrencesArea()" class="px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono-tech text-white">ATUALIZAR</button>
                </div>
                <div id="bo-agents-feed" class="space-y-3 max-h-[600px] overflow-y-auto"></div>
            </section>
        </main>
    `);
}

// ----------------------------------------------------------------------------
// 4. LÓGICA DE PRODUTIVIDADE (REP & SALÁRIO)
// ----------------------------------------------------------------------------
window.renderSelectedItemLiveValue = function() {
    const catId = document.getElementById("prod-cat-select")?.value;
    const badge = document.getElementById("prod-selected-item-badge");
    const cat = activityCategoriesCache.find(c => c.id === catId);
    if (!badge) return;
    if (!cat) {
        badge.textContent = "Valor deste item: -- REP | +R$ 0,00";
        return;
    }
    badge.textContent = `${cat.label}: vale ${cat.rep_points} REP e +R$ ${Number(cat.salary_bonus).toFixed(2)} após visto do comando`;
};

window.handleMemberAddActivity = async function(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-prod-add");
    const file = document.getElementById("prod-act-file")?.files?.[0];
    if (!file || !["image/png", "image/jpeg"].includes(file.type)) {
        showToast("É obrigatório anexar imagem PNG ou JPG.");
        return;
    }

    btn.disabled = true;
    try {
        let ocrText = "Anexo conferido visualmente.";
        if (typeof Tesseract !== "undefined") {
            try {
                const res = await Tesseract.recognize(file, "por+eng");
                ocrText = (res?.data?.text || "").trim().replace(/\s+/g, " ").slice(0, 500) || ocrText;
            } catch (_) {}
        }

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `activities/${currentUserProfile.id}/${Date.now()}_${safeName}`;
        const { error: upErr } = await sbClient.storage.from(EVIDENCE_BUCKET).upload(storagePath, file);
        if (upErr) { showToast(upErr.message); return; }

        const { error } = await sbClient.from("agent_activities").insert({
            agent_id: currentUserProfile.id,
            category_id: document.getElementById("prod-cat-select").value,
            title: document.getElementById("prod-act-title").value.trim(),
            description: document.getElementById("prod-act-desc").value.trim(),
            evidence_path: storagePath,
            evidence_name: file.name,
            evidence_mime: file.type,
            ocr_extracted_text: ocrText,
            status: "PENDENTE"
        });

        if (error) { showToast(error.message); return; }
        e.target.reset();
        await loadProductivityArea();
        showToast("Atividade enviada direto para a área de Produtividade!");
    } finally {
        btn.disabled = false;
    }
};

window.loadProductivityArea = async function() {
    if (!currentUserProfile?.id) return;
    const canCmd = isCommandAuthority();

    const cmdBox = document.getElementById("prod-command-box");
    if (cmdBox) {
        cmdBox.classList.toggle("hidden", !canCmd);
        cmdBox.classList.toggle("grid", canCmd);
    }

    const [catsRes, mineRes, profRes] = await Promise.all([
        sbClient.from("activity_categories_config").select("*").eq("active", true).order("rep_points", { ascending: true }),
        sbClient.from("agent_activities").select("*, activity_categories_config(label, rep_points, salary_bonus)").eq("agent_id", currentUserProfile.id).order("created_at", { ascending: false }),
        sbClient.from("profiles").select("total_rep, base_salary").eq("id", currentUserProfile.id).single()
    ]);

    activityCategoriesCache = catsRes.data || [];
    myActivitiesCache = mineRes.data || [];

    // Tabela em tempo real do valor de cada item
    const liveTable = document.getElementById("prod-live-values-table");
    if (liveTable) {
        liveTable.innerHTML = activityCategoriesCache.map(c => `
            <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-2.5">
                <p class="font-bold text-white truncate">${escapeHtml(c.label)}</p>
                <p class="font-mono-tech text-[11px] text-amber-300 mt-0.5">${c.rep_points} REP • +R$ ${Number(c.salary_bonus).toFixed(2)}</p>
            </div>
        `).join("");
    }

    const sel = document.getElementById("prod-cat-select");
    if (sel) {
        sel.innerHTML = activityCategoriesCache.map(c =>
            `<option value="${c.id}">${escapeHtml(c.label)} (${c.rep_points} REP / +R$ ${Number(c.salary_bonus).toFixed(2)})</option>`
        ).join("");
        renderSelectedItemLiveValue();
    }

    const baseSalary = Number(profRes.data?.base_salary || 0);
    const totalRep = Number(profRes.data?.total_rep || 0);
    const approvedBonus = myActivitiesCache
        .filter(a => a.status === "VISTO_APROVADO")
        .reduce((sum, a) => sum + Number(a.bonus_awarded || 0), 0);

    document.getElementById("prod-kpi-rep").textContent = `${totalRep} REP`;
    document.getElementById("prod-kpi-base").textContent = `R$ ${baseSalary.toFixed(2)}`;
    document.getElementById("prod-kpi-bonus").textContent = `+ R$ ${approvedBonus.toFixed(2)}`;
    document.getElementById("prod-kpi-total").textContent = `R$ ${(baseSalary + approvedBonus).toFixed(2)}`;

    document.getElementById("prod-my-list").innerHTML = myActivitiesCache.length
        ? myActivitiesCache.map(a => `
            <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
                <div class="flex justify-between text-xs">
                    <span class="font-bold text-white">${escapeHtml(a.title)}</span>
                    <span class="font-mono-tech ${a.status === "VISTO_APROVADO" ? "text-emerald-400" : "text-amber-300"}">${escapeHtml(a.status)}</span>
                </div>
                <p class="text-[11px] font-mono-tech text-blue-300">${escapeHtml(a.activity_categories_config?.label || "")} • +${a.rep_awarded} REP | +R$ ${Number(a.bonus_awarded).toFixed(2)}</p>
                <p class="text-xs text-slate-300">${escapeHtml(a.description)}</p>
            </div>
        `).join("")
        : `<p class="text-xs text-slate-500">Nenhuma atividade registrada ainda.</p>`;

    // Apenas Admin Suprema e Líderes veem controles de alterar valores e marcar como visto
    if (canCmd) {
        if (typeof refreshProfilesDirectory === "function") await refreshProfilesDirectory(false);
        const { data: allActs } = await sbClient
            .from("agent_activities")
            .select("*, activity_categories_config(label, rep_points, salary_bonus)")
            .order("created_at", { ascending: false });
        commandActivitiesCache = allActs || [];

        document.getElementById("prod-command-queue").innerHTML = commandActivitiesCache.map(a => {
            const author = typeof allProfilesMap !== "undefined" ? allProfilesMap.get(a.agent_id) : null;
            const isSelf = a.agent_id === currentUserProfile.id;
            return `
                <div class="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                    <div class="flex justify-between text-xs">
                        <span class="font-bold text-white">@${escapeHtml(author?.username || "membro")} • ${escapeHtml(a.title)}</span>
                        <span class="font-mono-tech text-amber-300">${escapeHtml(a.status)}</span>
                    </div>
                    <p class="text-xs text-slate-300">${escapeHtml(a.description)}</p>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <button type="button" onclick="downloadStorageFile('${EVIDENCE_BUCKET}', '${escapeHtml(a.evidence_path)}', '${escapeHtml(a.evidence_name)}')"
                            class="px-2.5 py-1 rounded bg-slate-800 text-blue-300 text-[10px] font-mono-tech">COMPROVANTE</button>
                        ${a.status === "PENDENTE" && !isSelf ? `
                            <div class="flex gap-2">
                                <button type="button" onclick="markActivityAsSeen('${a.id}', 'VISTO_APROVADO')"
                                    class="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">MARCAR COMO VISTO (+GANHO)</button>
                                <button type="button" onclick="markActivityAsSeen('${a.id}', 'RECUSADA')"
                                    class="px-2.5 py-1 rounded bg-red-700 text-white text-[10px] font-mono-tech">RECUSAR</button>
                            </div>
                        ` : `<span class="text-[10px] font-mono-tech text-slate-500">${isSelf ? "Próprio registro" : "Conferido"}</span>`}
                    </div>
                </div>
            `;
        }).join("");

        document.getElementById("prod-command-rules").innerHTML = activityCategoriesCache.map(c => `
            <div class="flex items-center gap-2 bg-slate-950 p-2 rounded-lg border border-slate-800 text-xs">
                <span class="flex-1 text-white truncate">${escapeHtml(c.label)}</span>
                <input type="number" id="rule-rep-${c.id}" value="${c.rep_points}" class="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-amber-300 font-mono-tech">
                <input type="number" step="0.01" id="rule-sal-${c.id}" value="${c.salary_bonus}" class="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-emerald-300 font-mono-tech">
                <button type="button" onclick="updateCategoryValuesCommand('${c.id}')" class="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">SALVAR</button>
            </div>
        `).join("");
    }
};

window.markActivityAsSeen = async function(actId, newStatus) {
    if (!isCommandAuthority()) {
        showToast("Apenas Admin Suprema e Líderes podem marcar como visto.");
        return;
    }
    const { error } = await sbClient.from("agent_activities").update({
        status: newStatus,
        reviewed_by: currentUserProfile.id,
        reviewed_at: new Date().toISOString()
    }).eq("id", actId);

    if (error) { showToast(error.message); return; }
    await loadProductivityArea();
    showToast("Status atualizado e ganho calculado automaticamente!");
};

window.updateCategoryValuesCommand = async function(catId) {
    if (!isCommandAuthority()) {
        showToast("Apenas Admin Suprema e Líderes podem alterar REP e valores.");
        return;
    }
    const repVal = parseInt(document.getElementById(`rule-rep-${catId}`).value, 10) || 0;
    const salVal = parseFloat(document.getElementById(`rule-sal-${catId}`).value) || 0;
    const { error } = await sbClient.from("activity_categories_config").update({
        rep_points: repVal,
        salary_bonus: salVal,
        updated_by: currentUserProfile.id,
        updated_at: new Date().toISOString()
    }).eq("id", catId);

    if (error) { showToast(error.message); return; }
    await loadProductivityArea();
    showToast("REP e acréscimo salarial atualizados!");
};

// ----------------------------------------------------------------------------
// 5. BOLETINS DE OCORRÊNCIA (ANÔNIMO "+" vs NOME + LINK PERFIL; SÓ AGENTES VÊM)
// ----------------------------------------------------------------------------
window.toggleAnonymousOccurrenceFields = function() {
    const isAnon = Boolean(document.getElementById("bo-is-anonymous")?.checked);
    const idFields = document.getElementById("bo-identified-fields");
    if (idFields) idFields.classList.toggle("hidden", isAnon);
};

window.handleRegisterOccurrence = async function(e) {
    e.preventDefault();
    if (!currentUserProfile?.id) return;
    const form = e.target;
    const btn = form.querySelector("button[type=submit]");
    const field = id => (document.getElementById(id)?.value || "").trim();

    const incidentType = field("bo-incident-type");
    const incidentLocation = field("bo-incident-location");
    const narrative = field("bo-narrative");
    const isAnonymous = Boolean(document.getElementById("bo-is-anonymous")?.checked);
    const reporterName = isAnonymous ? null : (field("bo-reporter-name") || currentUserProfile.name || currentUserProfile.username);
    const communityUrl = isAnonymous ? null : (field("bo-community-url") || null);

    if (!incidentType || !incidentLocation || !narrative) {
        showToast("Ocorrência, lugar e relato são obrigatórios.");
        return;
    }

    btn.disabled = true;
    try {
        const files = Array.from(document.getElementById("bo-files")?.files || []);
        const uploadedPaths = [];
        // Em denúncia anônima, o caminho do anexo não leva o ID da conta.
        const folder = isAnonymous ? "anonimo" : currentUserProfile.id;
        for (const f of files) {
            const safeName = f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
            const path = `occurrences/${folder}/${crypto.randomUUID()}_${safeName}`;
            const { error: upErr } = await sbClient.storage.from(EVIDENCE_BUCKET).upload(path, f);
            if (upErr) { showToast(`Erro no anexo ${f.name}: ${upErr.message}`); return; }
            uploadedPaths.push({ name: f.name, path });
        }

        const protocol = `BO-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
        const { error } = await sbClient.from("citizen_occurrences").insert({
            protocol_number: protocol,
            reporter_id: isAnonymous ? null : currentUserProfile.id,
            reporter_profile_type: currentUserProfile.account_type || "agent",
            is_anonymous: isAnonymous,
            reporter_name: reporterName,
            community_profile_url: communityUrl,
            incident_type: incidentType,
            incident_location: incidentLocation,
            narrative,
            attachment_paths: uploadedPaths,
            status: "AGUARDANDO AGENTES"
        });

        if (error) { showToast(`Erro ao registrar boletim: ${error.message}`); return; }
        form.reset();
        toggleAnonymousOccurrenceFields();
        await loadOccurrencesArea();
        showToast(`Boletim ${protocol} registrado!`);
    } finally {
        btn.disabled = false;
    }
};

window.loadOccurrencesArea = async function() {
    const feedEl = document.getElementById("bo-agents-feed");
    if (!feedEl) return;

    if (!isAgentAccount()) {
        feedEl.innerHTML = `
            <div class="bg-slate-950 border border-amber-500/30 rounded-xl p-4 text-xs font-mono-tech text-amber-200">
                Os boletins enviados são visualizados e acompanhados somente pelos agentes da corporação.
            </div>
        `;
        return;
    }

    const { data, error } = await sbClient
        .from("citizen_occurrences")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        feedEl.innerHTML = `<p class="text-xs text-red-400">Erro ao carregar boletins: ${escapeHtml(error.message)}</p>`;
        return;
    }

    citizenOccurrencesCache = data || [];
    feedEl.innerHTML = citizenOccurrencesCache.length
        ? citizenOccurrencesCache.map(o => {
            const anonBadge = o.is_anonymous
                ? `<span class="px-2 py-0.5 rounded bg-amber-950 text-amber-300 font-mono-tech text-[10px] font-bold">+ DENÚNCIA ANÔNIMA</span>`
                : `<span class="text-xs font-bold text-emerald-300">${escapeHtml(o.reporter_name || "Pessoa não informada")}</span>`;

            const profileLinkHtml = (!o.is_anonymous && /^https?:\/\//i.test(o.community_profile_url || ""))
                ? `<a href="${escapeHtml(o.community_profile_url)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-mono-tech text-blue-400 underline block">Perfil na Comunidade: ${escapeHtml(o.community_profile_url)}</a>`
                : "";

            return `
                <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                    <div class="flex items-center justify-between text-xs font-mono-tech">
                        <span class="text-amber-300 font-bold">${escapeHtml(o.protocol_number)} • ${escapeHtml(o.status)}</span>
                        ${anonBadge}
                    </div>
                    <p class="text-sm font-bold text-white">Ocorrência: ${escapeHtml(o.incident_type)}</p>
                    <p class="text-xs font-mono-tech text-slate-300">Local: ${escapeHtml(o.incident_location)}</p>
                    ${profileLinkHtml}
                    <p class="text-xs text-slate-300">${escapeHtml(o.narrative)}</p>
                </div>
            `;
        }).join("")
        : `<p class="text-xs font-mono-tech text-slate-500">Nenhum boletim registrado até o momento.</p>`;
};

initSentinelSystem();
