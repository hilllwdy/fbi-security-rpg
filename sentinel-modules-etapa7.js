(() => {
    if (window.__SENTINEL_AUTH_PAGES_V3__) return;
    window.__SENTINEL_AUTH_PAGES_V3__ = true;

    const ROLE_KEY = "sentinel_auth_area_v3";

    const AREAS = {
        citizen: {
            label: "Cidadão",
            subtitle: "Acesso e registro para cidadãos",
            areaFieldLabel: "Bairro / Região de atendimento",
            areaPlaceholder: "Ex: Centro, Zona Norte...",
            questions: [
                "Qual é o nome do bairro ou rua onde você cresceu?",
                "Qual foi o primeiro apelido ou animal de estimação?",
                "Qual é a sua lembrança de família mais marcante?"
            ]
        },
        agent: {
            label: "Agente",
            subtitle: "Acesso e registro operacional de agentes",
            areaFieldLabel: "Unidade / Divisão / Turno",
            areaPlaceholder: "Ex: Patrulhamento, Investigação, Turno Alfa...",
            questions: [
                "Qual foi a unidade ou equipe inicial do seu ingresso?",
                "Qual palavra-chave ou código de turno você utiliza?",
                "Em qual base ou setor ocorreu seu primeiro serviço?"
            ]
        },
        prosecutor: {
            label: "Promotor",
            subtitle: "Acesso e registro do Ministério Público",
            areaFieldLabel: "Promotoria / Área de atuação",
            areaPlaceholder: "Ex: Criminal, Patrimônio Público, Cível...",
            questions: [
                "Qual foi a primeira comarca ou promotoria de atuação?",
                "Qual princípio jurídico resume sua atuação ministerial?",
                "Em qual cidade ocorreu sua posse no Ministério Público?"
            ]
        },
        judge: {
            label: "Juiz",
            subtitle: "Acesso e registro da Magistratura",
            areaFieldLabel: "Vara / Competência judicial",
            areaPlaceholder: "Ex: Vara Criminal, Juízo Cível, Execução...",
            questions: [
                "Qual foi a primeira vara ou tribunal em que atuou?",
                "Qual referência institucional marca sua comarca?",
                "Qual obra ou tema jurídico você mais acompanha?"
            ]
        },
        lawyer: {
            label: "Advogado",
            subtitle: "Acesso e registro da Defesa / Advocacia",
            areaFieldLabel: "Área jurídica / Escritório",
            areaPlaceholder: "Ex: Direito Penal, Defesa Criminal, Família...",
            questions: [
                "Qual foi a primeira área do direito em que advogou?",
                "Qual o nome do seu primeiro escritório ou parceiro?",
                "Qual caso ou área marcou o início da sua advocacia?"
            ]
        }
    };

    function getSelectedRole() {
        const saved = localStorage.getItem(ROLE_KEY);
        return AREAS[saved] ? saved : "agent";
    }

    function setSelectedRole(role) {
        const valid = AREAS[role] ? role : "agent";
        localStorage.setItem(ROLE_KEY, valid);
        syncAllThreePages(valid);
    }

    function findAuthShell() {
        const loginForm = document.getElementById("form-login");
        if (loginForm) {
            // Sobe até o contêiner pai que envolve login/cadastro
            let el = loginForm.parentElement;
            while (el && el.parentElement && el.parentElement !== document.body) {
                const hasRegister = el.querySelector("#form-register");
                const isFullScreen = el.className.includes("fixed") || el.className.includes("min-h-screen") || el.id.toLowerCase().includes("auth") || el.id.toLowerCase().includes("login");
                if (hasRegister && isFullScreen) return el;
                el = el.parentElement;
            }
            return loginForm.parentElement;
        }
        return null;
    }

    function buildThreeAuthPages() {
        const loginForm = document.getElementById("form-login");
        const regForm = document.getElementById("form-register");
        const authContainer = findAuthShell();

        if (!loginForm || !authContainer || document.getElementById("sentinel-three-pages-auth")) return;

        // Esconde formulários antigos soltos sem removê-los do DOM (preserva IDs e lógica original)
        const oldWrapper = loginForm.closest("div.space-y-4, div.space-y-3, form")?.parentElement;
        if (regForm && regForm.parentElement) regForm.parentElement.classList.add("hidden");
        if (loginForm.parentElement) loginForm.parentElement.classList.add("hidden");

        const pagesHost = document.createElement("div");
        pagesHost.id = "sentinel-three-pages-auth";
        pagesHost.className = "w-full max-w-lg mx-auto bg-slate-900/95 border border-slate-700/80 rounded-2xl p-5 space-y-4 text-white shadow-2xl";

        pagesHost.innerHTML = `
            <!-- BARRA DE NAVEGAÇÃO ENTRE AS 3 PÁGINAS: LOGIN | CADASTRO | RECUPERAR -->
            <div class="grid grid-cols-3 gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800 text-xs font-mono-tech">
                <button type="button" id="page-tab-login" onclick="switchAuthPage('login')"
                    class="py-2 rounded-lg font-bold bg-blue-600 text-white transition">1. LOGIN</button>
                <button type="button" id="page-tab-register" onclick="switchAuthPage('register')"
                    class="py-2 rounded-lg font-semibold text-slate-300 hover:text-white transition">2. CADASTRO</button>
                <button type="button" id="page-tab-recover" onclick="switchAuthPage('recover')"
                    class="py-2 rounded-lg font-semibold text-slate-300 hover:text-white transition">3. RECUPERAR</button>
            </div>

            <!-- SELETOR DA ÁREA PRESENTE EM CADA UMA DAS 3 PÁGINAS -->
            <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
                <div class="flex items-center justify-between">
                    <span class="text-[11px] font-mono-tech text-amber-300 uppercase font-bold">
                        Em qual opção você se enquadra?
                    </span>
                    <span id="current-area-badge" class="text-[10px] font-mono-tech px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-500/30">
                        Agente
                    </span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px] font-mono-tech">
                    <button type="button" data-area-btn="citizen" onclick="chooseAuthArea('citizen')" class="area-choice-btn py-2 px-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Cidadão</button>
                    <button type="button" data-area-btn="agent" onclick="chooseAuthArea('agent')" class="area-choice-btn py-2 px-2 rounded-lg bg-blue-600 text-white font-bold">Agente</button>
                    <button type="button" data-area-btn="prosecutor" onclick="chooseAuthArea('prosecutor')" class="area-choice-btn py-2 px-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Promotor</button>
                    <button type="button" data-area-btn="judge" onclick="chooseAuthArea('judge')" class="area-choice-btn py-2 px-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Juiz</button>
                    <button type="button" data-area-btn="lawyer" onclick="chooseAuthArea('lawyer')" class="area-choice-btn py-2 px-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Advogado</button>
                </div>
                <p id="area-context-subtitle" class="text-xs text-slate-400">Acesso e registro operacional de agentes</p>
            </div>

            <!-- PÁGINA 1: LOGIN -->
            <div id="auth-page-login" class="space-y-3">
                <h2 class="text-base font-bold uppercase tracking-wide text-white">Página de Login</h2>
                <div class="space-y-2.5">
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">E-mail ou Usuário</label>
                        <input type="text" id="p3-login-identifier" placeholder="seu@email.com ou @usuario"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white">
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Senha</label>
                        <input type="password" id="p3-login-password" placeholder="••••••••"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white">
                    </div>
                    <div id="p3-login-area-extra" class="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 text-[11px] font-mono-tech text-blue-300">
                        Área selecionada para entrada: <strong id="p3-login-area-name">Agente</strong>
                    </div>
                    <button type="button" id="p3-btn-do-login" onclick="submitThreePageLogin()"
                        class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs font-mono-tech uppercase transition">
                        ENTRAR COMO AGENTE
                    </button>
                    <p id="p3-login-msg" class="text-xs font-mono-tech text-amber-300"></p>
                </div>
            </div>

            <!-- PÁGINA 2: CADASTRO -->
            <div id="auth-page-register" class="hidden space-y-3">
                <h2 class="text-base font-bold uppercase tracking-wide text-white">Página de Cadastro</h2>
                <div class="space-y-2.5">
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Nome Completo</label>
                        <input type="text" id="p3-reg-name" placeholder="Seu nome"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Usuário (@)</label>
                            <input type="text" id="p3-reg-username" placeholder="ex: joao.silva"
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">E-mail</label>
                            <input type="email" id="p3-reg-email" placeholder="seu@email.com"
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Senha</label>
                        <input type="password" id="p3-reg-password" placeholder="Crie uma senha"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div>
                        <label id="p3-reg-area-field-label" class="block text-[11px] font-mono-tech text-blue-300 uppercase mb-1">
                            Unidade / Divisão / Turno
                        </label>
                        <input type="text" id="p3-reg-area-detail" placeholder="Ex: Patrulhamento, Investigação, Turno Alfa..."
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-2.5 space-y-2">
                        <label class="block text-[10px] font-mono-tech text-amber-300 uppercase">
                            Pergunta de Recuperação da Área
                        </label>
                        <select id="p3-reg-question" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"></select>
                        <input type="text" id="p3-reg-answer" placeholder="Sua resposta de recuperação"
                            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                    </div>
                    <button type="button" onclick="submitThreePageRegister()"
                        class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs font-mono-tech uppercase transition">
                        CADASTRAR NA ÁREA SELECIONADA
                    </button>
                    <p id="p3-reg-msg" class="text-xs font-mono-tech text-emerald-300"></p>
                </div>
            </div>

            <!-- PÁGINA 3: RECUPERAR -->
            <div id="auth-page-recover" class="hidden space-y-3">
                <h2 class="text-base font-bold uppercase tracking-wide text-white">Página de Recuperação</h2>
                <div class="space-y-2.5">
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">E-mail ou Usuário Cadastrado</label>
                        <input type="text" id="p3-rec-identifier" placeholder="seu@email.com ou @usuario"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-amber-300 uppercase mb-1">Pergunta Correspondente à Área</label>
                        <select id="p3-rec-question" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"></select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Resposta de Recuperação</label>
                        <input type="text" id="p3-rec-answer" placeholder="Digite a resposta cadastrada"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button type="button" onclick="submitThreePageRecoveryCheck()"
                            class="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs font-mono-tech uppercase">
                            VALIDAR DADOS
                        </button>
                        <button type="button" onclick="submitThreePageResetEmail()"
                            class="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs font-mono-tech uppercase border border-slate-600">
                            ENVIAR LINK POR E-MAIL
                        </button>
                    </div>
                    <p id="p3-rec-msg" class="text-xs font-mono-tech text-amber-300"></p>
                </div>
            </div>
        `;

        // Coloca os 3 blocos dentro do container de autenticação mantendo os formulários originais intactos
        if (oldWrapper && oldWrapper !== authContainer) {
            oldWrapper.appendChild(pagesHost);
        } else {
            authContainer.appendChild(pagesHost);
        }

        syncAllThreePages(getSelectedRole());
    }

    window.switchAuthPage = function(pageName) {
        const pages = ["login", "register", "recover"];
        pages.forEach(p => {
            const box = document.getElementById(`auth-page-${p}`);
            const tab = document.getElementById(`page-tab-${p}`);
            if (box) box.classList.toggle("hidden", p !== pageName);
            if (tab) {
                tab.className = p === pageName
                    ? "py-2 rounded-lg font-bold bg-blue-600 text-white transition"
                    : "py-2 rounded-lg font-semibold text-slate-300 hover:text-white transition";
            }
        });
    };

    window.chooseAuthArea = function(role) {
        setSelectedRole(role);
    };

    function syncAllThreePages(role) {
        const info = AREAS[role] || AREAS.agent;

        document.querySelectorAll(".area-choice-btn").forEach(btn => {
            const active = btn.getAttribute("data-area-btn") === role;
            btn.className = active
                ? "area-choice-btn py-2 px-2 rounded-lg bg-blue-600 text-white font-bold"
                : "area-choice-btn py-2 px-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700";
        });

        const badge = document.getElementById("current-area-badge");
        const sub = document.getElementById("area-context-subtitle");
        const loginAreaName = document.getElementById("p3-login-area-name");
        const loginBtn = document.getElementById("p3-btn-do-login");
        const regFieldLbl = document.getElementById("p3-reg-area-field-label");
        const regFieldInp = document.getElementById("p3-reg-area-detail");
        const regQ = document.getElementById("p3-reg-question");
        const recQ = document.getElementById("p3-rec-question");

        if (badge) badge.textContent = info.label;
        if (sub) sub.textContent = info.subtitle;
        if (loginAreaName) loginAreaName.textContent = info.label;
        if (loginBtn) loginBtn.textContent = `ENTRAR COMO ${info.label.toUpperCase()}`;
        if (regFieldLbl) regFieldLbl.textContent = info.areaFieldLabel;
        if (regFieldInp) regFieldInp.placeholder = info.areaPlaceholder;

        const optionsHtml = info.questions.map(q => `<option value="${escapeHtml(q)}">${escapeHtml(q)}</option>`).join("");
        if (regQ) regQ.innerHTML = optionsHtml;
        if (recQ) recQ.innerHTML = optionsHtml;
    }

    async function resolveEmailFromIdentifier(identifier) {
        const clean = (identifier || "").trim();
        if (!clean) return "";
        if (clean.includes("@") && clean.includes(".")) return clean;

        const uname = clean.replace(/^@/, "");
        if (window.sbClient) {
            const { data } = await window.sbClient
                .from("profiles")
                .select("email")
                .eq("username", uname)
                .maybeSingle();
            if (data?.email) return data.email;
        }
        return clean;
    }

    window.submitThreePageLogin = async function() {
        const msgEl = document.getElementById("p3-login-msg");
        const identifier = (document.getElementById("p3-login-identifier")?.value || "").trim();
        const password = document.getElementById("p3-login-password")?.value || "";
        const chosenArea = getSelectedRole();

        if (!identifier || !password) {
            if (msgEl) msgEl.textContent = "Preencha e-mail/usuário e senha.";
            return;
        }

        if (!window.sbClient?.auth) {
            if (msgEl) msgEl.textContent = "Cliente de autenticação não encontrado.";
            return;
        }

        if (msgEl) msgEl.textContent = "Autenticando...";
        const email = await resolveEmailFromIdentifier(identifier);

        const { data, error } = await window.sbClient.auth.signInWithPassword({ email, password });
        if (error) {
            if (msgEl) msgEl.textContent = `Falha no login: ${error.message}`;
            return;
        }

        const uid = data?.user?.id;
        if (uid) {
            // Garante que o perfil exista ou tenha account_type salvo se ainda estiver vazio
            const { data: prof } = await window.sbClient
                .from("profiles")
                .select("id, account_type, is_creator")
                .eq("id", uid)
                .maybeSingle();

            if (prof && !prof.account_type) {
                await window.sbClient.from("profiles").update({ account_type: chosenArea }).eq("id", uid);
            }

            if (typeof window.hydrateAuthenticatedSession === "function") {
                await window.hydrateAuthenticatedSession(data.user);
            }
        }

        if (msgEl) msgEl.textContent = "Login realizado com sucesso!";
    };

    window.submitThreePageRegister = async function() {
        const msgEl = document.getElementById("p3-reg-msg");
        const name = (document.getElementById("p3-reg-name")?.value || "").trim();
        const username = (document.getElementById("p3-reg-username")?.value || "").trim().replace(/^@/, "").toLowerCase();
        const email = (document.getElementById("p3-reg-email")?.value || "").trim();
        const password = document.getElementById("p3-reg-password")?.value || "";
        const areaDetail = (document.getElementById("p3-reg-area-detail")?.value || "").trim();
        const question = document.getElementById("p3-reg-question")?.value || "";
        const answer = (document.getElementById("p3-reg-answer")?.value || "").trim().toLowerCase();
        const chosenArea = getSelectedRole();

        if (!name || !username || !email || !password) {
            if (msgEl) msgEl.textContent = "Preencha nome, usuário, e-mail e senha.";
            return;
        }

        if (msgEl) msgEl.textContent = "Criando conta...";
        const answerHash = answer ? btoa(unescape(encodeURIComponent(answer))) : null;

        const { data, error } = await window.sbClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    name,
                    username,
                    account_type: chosenArea,
                    area_detail: areaDetail
                }
            }
        });

        if (error) {
            if (msgEl) msgEl.textContent = `Erro no cadastro: ${error.message}`;
            return;
        }

        const uid = data?.user?.id;
        if (uid) {
            await window.sbClient.from("profiles").upsert({
                id: uid,
                name,
                username,
                email,
                account_type: chosenArea,
                area_detail: areaDetail || null,
                recovery_question: question || null,
                recovery_answer_hash: answerHash
            }, { onConflict: "id" });

            if (data?.session && typeof window.hydrateAuthenticatedSession === "function") {
                await window.hydrateAuthenticatedSession(data.user);
                return;
            }
        }

        if (msgEl) msgEl.textContent = `Cadastro concluído como ${AREAS[chosenArea].label}! Agora faça login na aba 1. LOGIN.`;
    };

    window.submitThreePageRecoveryCheck = async function() {
        const msgEl = document.getElementById("p3-rec-msg");
        const identifier = (document.getElementById("p3-rec-identifier")?.value || "").trim();
        const question = document.getElementById("p3-rec-question")?.value || "";
        const answer = (document.getElementById("p3-rec-answer")?.value || "").trim().toLowerCase();
        const chosenArea = getSelectedRole();

        if (!identifier || !answer) {
            if (msgEl) msgEl.textContent = "Informe usuário/e-mail e a resposta.";
            return;
        }

        const uname = identifier.replace(/^@/, "");
        const { data, error } = await window.sbClient
            .from("profiles")
            .select("username, email, account_type, recovery_question, recovery_answer_hash")
            .or(`username.eq.${uname},email.eq.${identifier}`)
            .maybeSingle();

        if (error || !data) {
            if (msgEl) msgEl.textContent = "Cadastro não encontrado.";
            return;
        }

        if ((data.account_type || "agent") !== chosenArea) {
            if (msgEl) msgEl.textContent = `Este cadastro pertence à área ${data.account_type || "agent"}, não a ${chosenArea}.`;
            return;
        }

        const hash = btoa(unescape(encodeURIComponent(answer)));
        if (data.recovery_question === question && data.recovery_answer_hash === hash) {
            if (msgEl) msgEl.textContent = "Pergunta e resposta confirmadas! Clique em ENVIAR LINK POR E-MAIL para redefinir a senha.";
        } else {
            if (msgEl) msgEl.textContent = "Resposta incorreta para a pergunta selecionada.";
        }
    };

    window.submitThreePageResetEmail = async function() {
        const msgEl = document.getElementById("p3-rec-msg");
        const identifier = (document.getElementById("p3-rec-identifier")?.value || "").trim();
        const email = await resolveEmailFromIdentifier(identifier);

        if (!email || !email.includes("@")) {
            if (msgEl) msgEl.textContent = "Informe um e-mail válido para enviar o link de recuperação.";
            return;
        }

        const { error } = await window.sbClient.auth.resetPasswordForEmail(email);
        if (error) {
            if (msgEl) msgEl.textContent = `Erro ao enviar e-mail: ${error.message}`;
        } else {
            if (msgEl) msgEl.textContent = `Link de recuperação enviado para ${email}.`;
        }
    };

    // ------------------------------------------------------------------------
    // ADMIN SUPREMA: RELACIONAR QUALQUER LOGIN A QUALQUER ÁREA
    // ------------------------------------------------------------------------
    function injectAdminSupremaRoleLinker() {
        if (!window.currentUserProfile?.is_creator) return;
        const admContainer = document.getElementById("workspace-adm") || document.getElementById("tab-adm") || document.querySelector("[id*='adm']");
        if (!admContainer || document.getElementById("admin-suprema-role-linker")) return;

        const box = document.createElement("div");
        box.id = "admin-suprema-role-linker";
        box.className = "glass-panel rounded-2xl p-4 border border-amber-500/40 space-y-3 mt-4";
        box.innerHTML = `
            <div class="flex items-center justify-between">
                <h3 class="text-xs font-mono-tech text-amber-300 uppercase font-bold">
                    Admin Suprema • Relacionar Login a Qualquer Área (Independente da Escolha)
                </h3>
                <button type="button" onclick="loadAdminSupremaRoleUsers()" class="px-2.5 py-1 rounded bg-slate-800 text-[10px] font-mono-tech text-white">ATUALIZAR</button>
            </div>
            <div id="admin-suprema-users-linker-list" class="space-y-2 max-h-72 overflow-y-auto text-xs"></div>
        `;
        admContainer.appendChild(box);
        loadAdminSupremaRoleUsers();
    }

    window.loadAdminSupremaRoleUsers = async function() {
        const listEl = document.getElementById("admin-suprema-users-linker-list");
        if (!listEl || !window.currentUserProfile?.is_creator) return;

        const { data, error } = await window.sbClient
            .from("profiles")
            .select("id, name, username, email, account_type")
            .order("username", { ascending: true });

        if (error) {
            listEl.innerHTML = `<p class="text-red-400">${escapeHtml(error.message)}</p>`;
            return;
        }

        const roles = ["citizen", "agent", "prosecutor", "judge", "lawyer"];
        listEl.innerHTML = (data || []).map(u => `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <div>
                    <p class="font-bold text-white">${escapeHtml(u.name || u.username)} <span class="text-slate-400 font-mono-tech">@${escapeHtml(u.username || "")}</span></p>
                    <p class="text-[10px] font-mono-tech text-slate-400">${escapeHtml(u.email || "")}</p>
                </div>
                <div class="flex items-center gap-2">
                    <select id="link-role-${u.id}" class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono-tech text-amber-300">
                        ${roles.map(r => `<option value="${r}" ${(u.account_type || "agent") === r ? "selected" : ""}>${AREAS[r].label}</option>`).join("")}
                    </select>
                    <button type="button" onclick="adminLinkUserArea('${u.id}')" class="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-mono-tech font-bold">
                        VINCULAR
                    </button>
                </div>
            </div>
        `).join("");
    };

    window.adminLinkUserArea = async function(userId) {
        if (!window.currentUserProfile?.is_creator) return;
        const selRole = document.getElementById(`link-role-${userId}`)?.value || "agent";
        const { error } = await window.sbClient
            .from("profiles")
            .update({ account_type: selRole })
            .eq("id", userId);

        if (error) {
            showToast(`Erro ao relacionar login: ${error.message}`);
            return;
        }
        showToast(`Login vinculado à área ${AREAS[selRole]?.label || selRole}!`);
    };

    const origHydrate = window.hydrateAuthenticatedSession;
    if (typeof origHydrate === "function" && !origHydrate.__v3Hooked) {
        const hooked = async function(authUser) {
            await origHydrate.call(this, authUser);
            injectAdminSupremaRoleLinker();
        };
        hooked.__v3Hooked = true;
        window.hydrateAuthenticatedSession = hooked;
    }

    function boot() {
        buildThreeAuthPages();
        injectAdminSupremaRoleLinker();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();


