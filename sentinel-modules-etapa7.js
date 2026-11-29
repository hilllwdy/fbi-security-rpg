// ============================================================================
// SENTINEL INTRANET — SUPORTE, PRODUTIVIDADE, PORTAIS & BOLETINS DE OCORRÊNCIA
// ============================================================================

const EVIDENCE_BUCKET = "portal-evidence";

const RECOVERY_QUESTIONS_BY_PROFILE = {
    agent: [
        "Qual foi o codinome ou unidade inicial do seu ingresso na corporação?",
        "Qual é a palavra-chave operacional secreta do seu turno?",
        "Em qual setor ou base você realizou seu primeiro treinamento?"
    ],
    citizen: [
        "Qual é o nome do bairro ou rua onde você cresceu?",
        "Qual foi o primeiro animal de estimação ou apelido de infância?",
        "Qual é a sua comida ou memória de família favorita?"
    ],
    lawyer: [
        "Qual foi a primeira área do direito em que você atuou na advocacia?",
        "Qual é o nome do seu primeiro escritório ou colega de banca?",
        "Qual caso ou tema jurídico marcou o início da sua atuação?"
    ],
    prosecutor: [
        "Qual foi a primeira comarca ou promotoria de atuação ministerial?",
        "Qual é o lema ou princípio jurídico que norteia suas denúncias?",
        "Em qual cidade ocorreu sua posse no Ministério Público?"
    ],
    judge: [
        "Qual foi a primeira vara ou tribunal de atuação na magistratura?",
        "Qual é a frase ou referência institucional da sua comarca?",
        "Qual livro jurídico ou doutrina você mais consulta?"
    ]
};

let activityCategoriesCache = [];
let myActivitiesCache = [];
let commandActivitiesCache = [];
let occurrencesCache = [];

function initSentinelSystem() {
    injectAuthProfileTabsAndRecovery();
    injectDedicatedTabsAndPanels();
    bindStrictTabIsolation();
    patchSupportTicketsQuery();
}

function isCommandAuthority() {
    if (!currentUserProfile) return false;
    return Boolean(currentUserProfile.is_creator || currentUserProfile.is_division_director);
}

function isAgentAccount() {
    if (!currentUserProfile) return false;
    return (currentUserProfile.account_type || "agent") === "agent" && !currentUserProfile.banned;
}

// ----------------------------------------------------------------------------
// 1. CORREÇÃO SUPORTE: MEUS PROTOCOLOS REGISTRADOS (created_by)
// ----------------------------------------------------------------------------
function patchSupportTicketsQuery() {
    const origLoadSupport = window.loadSupportTickets;
    window.loadSupportTickets = async function() {
        try {
            if (!currentUserProfile?.id) return;
            const { data, error } = await sbClient
                .from("support_tickets")
                .select("id, protocol_code, created_by, subject, description, status, admin_reply, created_at")
                .eq("created_by", currentUserProfile.id)
                .order("created_at", { ascending: false });

            if (error) {
                console.warn("Erro ao carregar protocolos:", error.message);
                return;
            }

            const container =
                document.getElementById("my-support-tickets-list") ||
                document.getElementById("support-protocols-list") ||
                document.querySelector("[data-my-protocols]");

            if (container) {
                container.innerHTML = (data || []).length
                    ? data.map(t => `
                        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
                            <div class="flex items-center justify-between text-xs font-mono-tech">
                                <span class="text-amber-300 font-bold">${escapeHtml(t.protocol_code || t.id.slice(0, 8))}</span>
                                <span class="text-blue-300">${escapeHtml(t.status || "ABERTO")}</span>
                            </div>
                            <p class="text-xs font-bold text-white">${escapeHtml(t.subject || "Protocolo de Suporte")}</p>
                            <p class="text-xs text-slate-300">${escapeHtml(t.description || "")}</p>
                            ${t.admin_reply ? `<p class="text-[11px] text-emerald-300 bg-emerald-950/30 p-2 rounded">Resposta: ${escapeHtml(t.admin_reply)}</p>` : ""}
                        </div>
                    `).join("")
                    : `<p class="text-xs font-mono-tech text-slate-500">Nenhum protocolo registrado até o momento.</p>`;
            }

            if (typeof origLoadSupport === "function") {
                try { await origLoadSupport(); } catch (_) {}
            }
        } catch (err) {
            console.warn("Falha no patch de suporte:", err);
        }
    };
}

// ----------------------------------------------------------------------------
// 2. LOGIN, CADASTRO E RECUPERAÇÃO SEPARADOS POR PERFIL (SEM PEDIR DOCUMENTO)
// ----------------------------------------------------------------------------
function injectAuthProfileTabsAndRecovery() {
    const loginForm = document.getElementById("form-login");
    if (loginForm && !document.getElementById("auth-profile-tabs")) {
        const tabsBar = document.createElement("div");
        tabsBar.id = "auth-profile-tabs";
        tabsBar.className = "bg-slate-950/90 border border-slate-800 rounded-xl p-2.5 mb-3 space-y-2";
        tabsBar.innerHTML = `
            <div class="flex items-center justify-between">
                <span class="text-[10px] font-mono-tech text-slate-400 uppercase">Acesso por Perfil</span>
                <button type="button" onclick="openRecoveryModalForSelectedProfile()" class="text-[10px] font-mono-tech text-amber-300 underline">
                    Recuperar conta
                </button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[10px] font-mono-tech">
                <button type="button" data-auth-profile="agent" onclick="setAuthProfileTab('agent', this)" class="auth-p-btn px-2 py-1.5 rounded-lg bg-blue-600 text-white font-bold">Agente</button>
                <button type="button" data-auth-profile="citizen" onclick="setAuthProfileTab('citizen', this)" class="auth-p-btn px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Cidadão</button>
                <button type="button" data-auth-profile="lawyer" onclick="setAuthProfileTab('lawyer', this)" class="auth-p-btn px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Advogado</button>
                <button type="button" data-auth-profile="prosecutor" onclick="setAuthProfileTab('prosecutor', this)" class="auth-p-btn px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Promotor</button>
                <button type="button" data-auth-profile="judge" onclick="setAuthProfileTab('judge', this)" class="auth-p-btn px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Juiz</button>
            </div>
            <p id="auth-profile-banner" class="text-[11px] font-mono-tech text-blue-300">
                Portal selecionado: Agente Policial
            </p>
            <input type="hidden" id="selected-auth-profile" value="agent">
        `;
        loginForm.parentNode.insertBefore(tabsBar, loginForm);
    }

    const regForm = document.getElementById("form-register");
    if (regForm && !document.getElementById("reg-profile-tabs")) {
        const regBox = document.createElement("div");
        regBox.id = "reg-profile-tabs";
        regBox.className = "bg-slate-950/90 border border-blue-500/40 rounded-xl p-3 mb-3 space-y-2.5";
        regBox.innerHTML = `
            <span class="block text-[10px] font-mono-tech text-blue-300 uppercase font-bold">
                Cadastro Separado por Perfil (Sem exigência de documento)
            </span>
            <select id="reg-account-type" onchange="onRegProfileChange()"
                class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-mono-tech">
                <option value="agent">Cadastro de Agente</option>
                <option value="citizen">Cadastro de Cidadão</option>
                <option value="lawyer">Cadastro de Advogado</option>
                <option value="prosecutor">Cadastro de Promotor</option>
                <option value="judge">Cadastro de Juiz</option>
            </select>
            <div class="space-y-1.5 pt-1 border-t border-slate-800">
                <label class="block text-[10px] font-mono-tech text-amber-300 uppercase">Pergunta de Recuperação do Perfil</label>
                <select id="reg-recovery-question" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"></select>
                <input type="text" id="reg-recovery-answer" placeholder="Resposta de recuperação (obrigatória)"
                    class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
            </div>
        `;
        regForm.insertBefore(regBox, regForm.firstChild);
        onRegProfileChange();
    }

    // Modal de recuperação por perfil
    if (!document.getElementById("profile-recovery-modal")) {
        document.body.insertAdjacentHTML("beforeend", `
            <div id="profile-recovery-modal" class="hidden fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                <div class="glass-panel max-w-md w-full rounded-2xl p-5 border border-slate-700 space-y-3">
                    <div class="flex items-center justify-between">
                        <h3 id="rec-modal-title" class="text-sm font-bold text-amber-300 uppercase font-mono-tech">Recuperação de Conta</h3>
                        <button type="button" onclick="closeRecoveryModal()" class="text-xs text-slate-400 hover:text-white">✕</button>
                    </div>
                    <select id="rec-profile-select" onchange="updateRecoveryQuestionsList()"
                        class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono-tech">
                        <option value="agent">Agente</option>
                        <option value="citizen">Cidadão</option>
                        <option value="lawyer">Advogado</option>
                        <option value="prosecutor">Promotor</option>
                        <option value="judge">Juiz</option>
                    </select>
                    <input type="text" id="rec-username-input" placeholder="Seu @usuário cadastrado"
                        class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    <select id="rec-question-select" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></select>
                    <input type="text" id="rec-answer-input" placeholder="Digite a resposta de recuperação"
                        class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    <button type="button" onclick="verifyProfileRecovery()" class="w-full accent-btn text-white py-2 rounded-xl text-xs font-mono-tech uppercase">
                        VERIFICAR PERGUNTA DE RECUPERAÇÃO
                    </button>
                    <p id="rec-feedback-msg" class="text-xs font-mono-tech text-emerald-300"></p>
                </div>
            </div>
        `);
        updateRecoveryQuestionsList();
    }
}

window.setAuthProfileTab = function(profileKey, btnEl) {
    const labels = {
        agent: "Portal selecionado: Agente Policial",
        citizen: "Portal selecionado: Cidadão",
        lawyer: "Portal selecionado: Advogado (Defesa)",
        prosecutor: "Portal selecionado: Promotor (Ministério Público)",
        judge: "Portal selecionado: Juiz (Judiciário)"
    };
    const hidden = document.getElementById("selected-auth-profile");
    if (hidden) hidden.value = profileKey;

    const banner = document.getElementById("auth-profile-banner");
    if (banner) banner.textContent = labels[profileKey] || labels.agent;

    document.querySelectorAll(".auth-p-btn").forEach(b => {
        b.className = "auth-p-btn px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700";
    });
    if (btnEl) {
        btnEl.className = "auth-p-btn px-2 py-1.5 rounded-lg bg-blue-600 text-white font-bold";
    }
};

window.onRegProfileChange = function() {
    const type = document.getElementById("reg-account-type")?.value || "agent";
    const qSel = document.getElementById("reg-recovery-question");
    if (!qSel) return;
    const qs = RECOVERY_QUESTIONS_BY_PROFILE[type] || RECOVERY_QUESTIONS_BY_PROFILE.agent;
    qSel.innerHTML = qs.map(q => `<option value="${escapeHtml(q)}">${escapeHtml(q)}</option>`).join("");
};

window.openRecoveryModalForSelectedProfile = function() {
    const selected = document.getElementById("selected-auth-profile")?.value || "agent";
    const selEl = document.getElementById("rec-profile-select");
    if (selEl) selEl.value = selected;
    updateRecoveryQuestionsList();
    document.getElementById("profile-recovery-modal")?.classList.remove("hidden");
};

window.closeRecoveryModal = function() {
    document.getElementById("profile-recovery-modal")?.classList.add("hidden");
};

window.updateRecoveryQuestionsList = function() {
    const prof = document.getElementById("rec-profile-select")?.value || "agent";
    const qSel = document.getElementById("rec-question-select");
    const titleEl = document.getElementById("rec-modal-title");
    if (titleEl) titleEl.textContent = `Recuperação — ${prof.toUpperCase()}`;
    if (!qSel) return;
    const qs = RECOVERY_QUESTIONS_BY_PROFILE[prof] || RECOVERY_QUESTIONS_BY_PROFILE.agent;
    qSel.innerHTML = qs.map(q => `<option value="${escapeHtml(q)}">${escapeHtml(q)}</option>`).join("");
};

window.verifyProfileRecovery = async function() {
    const prof = document.getElementById("rec-profile-select")?.value;
    const uname = (document.getElementById("rec-username-input")?.value || "").trim().replace(/^@/, "");
    const q = document.getElementById("rec-question-select")?.value;
    const ans = (document.getElementById("rec-answer-input")?.value || "").trim().toLowerCase();
    const msgEl = document.getElementById("rec-feedback-msg");

    if (!uname || !ans) {
        msgEl.textContent = "Informe o usuário e a resposta de recuperação.";
        return;
    }

    const { data, error } = await sbClient
        .from("profiles")
        .select("id, username, account_type, recovery_question, recovery_answer_hash")
        .eq("username", uname)
        .maybeSingle();

    if (error || !data) {
        msgEl.textContent = "Usuário não encontrado.";
        return;
    }
    if ((data.account_type || "agent") !== prof) {
        msgEl.textContent = `Este usuário pertence ao perfil ${data.account_type || "agent"}, não a ${prof}.`;
        return;
    }
    if (data.recovery_question === q && data.recovery_answer_hash === btoa(unescape(encodeURIComponent(ans)))) {
        msgEl.textContent = "Validação confirmada! Utilize a redefinição de senha no painel de acesso.";
    } else {
        msgEl.textContent = "Pergunta ou resposta de recuperação não confere.";
    }
};

const _origHydrateSession = typeof hydrateAuthenticatedSession === "function" ? hydrateAuthenticatedSession : null;
if (_origHydrateSession) {
    hydrateAuthenticatedSession = async function(authUser) {
        const regType = document.getElementById("reg-account-type")?.value;
        const recQ = document.getElementById("reg-recovery-question")?.value;
        const recA = (document.getElementById("reg-recovery-answer")?.value || "").trim().toLowerCase();

        if (regType) {
            const payload = { account_type: regType };
            if (recQ) payload.recovery_question = recQ;
            if (recA) payload.recovery_answer_hash = btoa(unescape(encodeURIComponent(recA)));
            await sbClient.from("profiles").update(payload).eq("id", authUser.id);
        }

        await _origHydrateSession(authUser);
        applyAccessByRoleAndDivision();
        if (typeof window.loadSupportTickets === "function") {
            window.loadSupportTickets();
        }
    };
}

function applyAccessByRoleAndDivision() {
    if (!currentUserProfile) return;
    const accType = currentUserProfile.account_type || "agent";
    const isAg = accType === "agent";

    // Boletins apenas agentes podem ver/acessar independentemente da divisão
    const occNav = document.getElementById("nav-occurrences") || document.getElementById("nav-citizen-occurrences");
    if (occNav) occNav.classList.toggle("hidden", !isAg);

    // Oculta ferramentas internas exclusivas de agentes para perfis externos/judiciais
    ["nav-dossiers", "nav-fbidocs", "nav-arsenal", "nav-chat", "nav-comms", "nav-productivity"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle("hidden", !isAg);
    });
}

// ----------------------------------------------------------------------------
// 3. ISOLAMENTO ESTRITO DE ABAS (SEM VAZAR PARA ARSENAL, CHAT, FOLHA ETC.)
// ----------------------------------------------------------------------------
function getAllPanels() {
    return Array.from(document.querySelectorAll("#app-screen main, [id^='workspace-'], [id^='tab-']"));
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
// 4. ABAS DEDICADAS: PRODUTIVIDADE & BOLETINS DE OCORRÊNCIA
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
// 5. LÓGICA DE PRODUTIVIDADE (REP & SALÁRIO)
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
// 6. BOLETINS DE OCORRÊNCIA (ANÔNIMO "+" vs NOME + LINK PERFIL; SÓ AGENTES VÊM)
// ----------------------------------------------------------------------------
window.toggleAnonymousOccurrenceFields = function() {
    const isAnon = Boolean(document.getElementById("bo-is-anonymous")?.checked);
    const idFields = document.getElementById("bo-identified-fields");
    if (idFields) idFields.classList.toggle("hidden", isAnon);
};

window.handleRegisterOccurrence = async function(e) {
    e.preventDefault();
    const incidentType = (document.getElementById("bo-incident-type")?.value || "").trim();
    const incidentLocation = (document.getElementById("bo-incident-location")?.value || "").trim();
    const narrative = (document.getElementById("bo-narrative")?.value || "").trim();
    const isAnonymous = Boolean(document.getElementById("bo-is-anonymous")?.checked);
    const reporterName = isAnonymous ? null : ((document.getElementById("bo-reporter-name")?.value || "").trim() || currentUserProfile?.name || currentUserProfile?.username || "Usuário");
    const communityUrl = isAnonymous ? null : ((document.getElementById("bo-community-url")?.value || "").trim() || null);

    if (!incidentType || !incidentLocation) {
        showToast("Ocorrência e lugar onde foi cometida são obrigatórios.");
        return;
    }

    const files = Array.from(document.getElementById("bo-files")?.files || []);
    const uploadedPaths = [];
    for (const f of files) {
        const path = `occurrences/${currentUserProfile.id}/${Date.now()}_${f.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: upErr } = await sbClient.storage.from(EVIDENCE_BUCKET).upload(path, f);
        if (!upErr) uploadedPaths.push({ name: f.name, path });
    }

    const protocol = `BO-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const { error } = await sbClient.from("citizen_occurrences").insert({
        protocol_number: protocol,
        reporter_id: currentUserProfile.id,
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
    e.target.reset();
    toggleAnonymousOccurrenceFields();
    await loadOccurrencesArea();
    showToast(`Boletim ${protocol} registrado!`);
};

window.loadOccurrencesArea = async function() {
    const feedEl = document.getElementById("bo-agents-feed");
    if (!feedEl) return;

    if (!isAgentAccount()) {
        feedEl.innerHTML = `
            <div class="bg-slate-950 border border-amber-500/30 rounded-xl p-4 text-xs font-mono-tech text-amber-200">
                Seu boletim foi registrado com sucesso. A visualização e o acompanhamento dos boletins são restritos aos agentes da corporação.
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

    occurrencesCache = data || [];
    feedEl.innerHTML = occurrencesCache.length
        ? occurrencesCache.map(o => {
            const anonBadge = o.is_anonymous
                ? `<span class="px-2 py-0.5 rounded bg-amber-950 text-amber-300 font-mono-tech text-[10px] font-bold">+ DENÚNCIA ANÔNIMA</span>`
                : `<span class="text-xs font-bold text-emerald-300">${escapeHtml(o.reporter_name || "Pessoa não informada")}</span>`;

            const profileLinkHtml = (!o.is_anonymous && o.community_profile_url)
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

