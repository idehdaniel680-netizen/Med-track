
const API_URL = "https://med-track-backend.vercel.app/";

const $ = (id) => document.getElementById(id);

window.currentConversationId = null;

// =====================================
// SIDEBAR
// =====================================

const sidebar = $("sidebar");
const menuToggle = $("menuToggle");

menuToggle?.addEventListener("click", () => {
    sidebar?.classList.toggle("active");
});

// =====================================
// AUTHENTICATION
// =====================================

const authOverlay = $("authOverlay");
const loginPanel = $("loginPanel");
const registerPanel = $("registerPanel");

function getToken() {
    return sessionStorage.getItem("medtrack_token");
}

function openLogin() {
    authOverlay?.classList.add("active");
    loginPanel?.classList.remove("d-none");
    registerPanel?.classList.add("d-none");
}

function closeAuth() {
    authOverlay?.classList.remove("active");
}

function updateUserInterface(user) {
    $("profileName").textContent = user.full_name;
    $("profileStatus").textContent = "Logged in";

    $("profileAvatar").textContent = user.full_name
        .trim()
        .charAt(0)
        .toUpperCase();

    $("welcomeName").textContent =
        user.full_name.split(" ")[0] + "!";

    $("openAuthBtn").textContent = "Sign out";
}

// =====================================
// CLEAR CHAT
// =====================================

function clearChat() {
    const container = $("chatMessages");

    if (!container) return;

    container.querySelectorAll(".chat-message").forEach(message => {
        message.remove();
    });

    if (!container.querySelector(".chat-intro")) {
        const intro = document.createElement("div");

        intro.className = "chat-intro";

        intro.innerHTML = `
            <div class="chat-avatar">
                <i class="bi bi-heart-pulse-fill"></i>
            </div>
            <div>
                <strong>MedTrack Assistant</strong>
                <p>Hello! What would you like to know about your health today?</p>
            </div>
        `;

        const chatForm = $("chatForm");

        if (chatForm && chatForm.parentElement === container) {
            container.insertBefore(intro, chatForm);
        } else {
            container.appendChild(intro);
        }
    }

    window.currentConversationId = null;
}

// =====================================
// CLEAR HISTORY
// =====================================

function clearHistory(message = "Sign in to see your conversations.") {
    const history = $("conversationHistory");

    if (!history) return;

    history.innerHTML = "";

    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = message;

    history.appendChild(empty);
}

// =====================================
// LOGOUT
// =====================================

function logoutUser() {
    sessionStorage.removeItem("medtrack_token");

    $("profileName").textContent = "Guest User";
    $("profileStatus").textContent = "Not logged in";
    $("profileAvatar").textContent = "G";
    $("welcomeName").textContent = "there!";
    $("openAuthBtn").textContent = "Sign in";

    clearChat();
    clearHistory();

    closeAuth();
}

// =====================================
// OPEN / CLOSE AUTH MODAL
// =====================================

$("openAuthBtn")?.addEventListener("click", () => {
    if (getToken()) {
        logoutUser();
    } else {
        openLogin();
    }
});

$("closeAuthBtn")?.addEventListener("click", closeAuth);

authOverlay?.addEventListener("click", event => {
    if (event.target === authOverlay) {
        closeAuth();
    }
});

// =====================================
// SWITCH LOGIN / REGISTER
// =====================================

$("showRegister")?.addEventListener("click", event => {
    event.preventDefault();

    loginPanel.classList.add("d-none");
    registerPanel.classList.remove("d-none");
});

$("showLogin")?.addEventListener("click", event => {
    event.preventDefault();

    registerPanel.classList.add("d-none");
    loginPanel.classList.remove("d-none");
});

// =====================================
// REGISTER USER
// =====================================

$("registerForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const form = $("registerForm");
    const messageBox = $("registerMessage");
    const button = form.querySelector("button[type='submit']");

    const full_name = $("registerName").value.trim();
    const email = $("registerEmail").value.trim();
    const password = $("registerPassword").value;

    button.disabled = true;
    button.textContent = "Creating account...";
    messageBox.textContent = "";

    try {
        const response = await fetch(`${API_URL}/api/auth/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                full_name,
                email,
                password
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || "Registration failed.");
        }

        messageBox.className = "auth-message text-success";
        messageBox.textContent = "Account created! You can now sign in.";

        form.reset();

        setTimeout(() => {
            registerPanel.classList.add("d-none");
            loginPanel.classList.remove("d-none");
            $("loginEmail").value = email;
        }, 1000);

    } catch (error) {
        messageBox.className = "auth-message text-danger";
        messageBox.textContent = error.message;

    } finally {
        button.disabled = false;
        button.textContent = "Create account";
    }
});

// =====================================
// LOGIN USER
// =====================================

$("loginForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const form = $("loginForm");
    const messageBox = $("loginMessage");
    const button = form.querySelector("button[type='submit']");

    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    button.disabled = true;
    button.textContent = "Signing in...";
    messageBox.textContent = "";

    try {
        const response = await fetch(`${API_URL}/api/auth/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || "Login failed.");
        }

        sessionStorage.setItem("medtrack_token", result.access_token);

        const userResponse = await fetch(`${API_URL}/api/auth/me`, {
            headers: {
                "Authorization": `Bearer ${result.access_token}`
            }
        });

        if (!userResponse.ok) {
            throw new Error("Unable to load your user profile.");
        }

        const user = await userResponse.json();

        updateUserInterface(user);
        clearChat();
        closeAuth();
        form.reset();

        await loadConversations();

    } catch (error) {
        messageBox.className = "auth-message text-danger";
        messageBox.textContent = error.message;

    } finally {
        button.disabled = false;
        button.textContent = "Sign in";
    }
});

// =====================================
// SIDEBAR LOGOUT
// =====================================

$("sidebarLogout")?.addEventListener("click", event => {
    event.preventDefault();

    if (getToken()) {
        logoutUser();
    } else {
        openLogin();
    }
});

// =====================================
// AUTHENTICATED REQUEST
// =====================================

async function authFetch(url, options = {}) {
    const token = getToken();

    if (!token) {
        throw new Error("Please sign in to continue.");
    }

    const response = await fetch(url, {
        ...options,
        headers: {
            ...(options.headers || {}),
            "Authorization": `Bearer ${token}`
        }
    });

    if (response.status === 401) {
        logoutUser();
        throw new Error("Your session has expired. Please sign in again.");
    }

    return response;
}

// =====================================
// LOAD CONVERSATION HISTORY
// =====================================

async function loadConversations() {
    const history = $("conversationHistory");

    if (!history) {
        console.error("conversationHistory element not found.");
        return;
    }

    if (!getToken()) {
        clearHistory();
        return;
    }

    history.innerHTML =
        `<p class="history-empty">Loading conversations...</p>`;

    try {
        const response = await authFetch(
            `${API_URL}/api/chat/conversations`
        );

        const data = await response.json();

        console.log("Conversation list response:", data);

        if (!response.ok) {
            throw new Error(
                data.detail || "Could not load conversations."
            );
        }

        // Accept different list response formats.
        let conversations = [];

        if (Array.isArray(data)) {
            conversations = data;
        } else if (Array.isArray(data.conversations)) {
            conversations = data.conversations;
        } else if (Array.isArray(data.items)) {
            conversations = data.items;
        } else if (Array.isArray(data.data)) {
            conversations = data.data;
        }

        history.innerHTML = "";

        if (conversations.length === 0) {
            clearHistory("No conversations yet.");
            return;
        }

        conversations.forEach(conversation => {
            const conversationId = conversation.id;

            if (!conversationId) return;

            const item = document.createElement("button");

            item.type = "button";
            item.className = "history-item";

            item.textContent =
                conversation.title || "New conversation";

            item.title = item.textContent;

            if (
                Number(conversationId) ===
                Number(window.currentConversationId)
            ) {
                item.classList.add("active");
            }

            item.addEventListener("click", () => {
                openConversation(conversationId);
            });

            history.appendChild(item);
        });

        if (!history.children.length) {
            clearHistory("No conversations found.");
        }

    } catch (error) {
        console.error("Conversation history error:", error);
        clearHistory(error.message);
    }
}

// =====================================
// DISPLAY CHAT MESSAGE
// =====================================

function addChatMessage(role, content) {
    const container = $("chatMessages");
    const chatForm = $("chatForm");

    if (!container) {
        console.error("Chat messages container not found.");
        return null;
    }

    container.querySelector(".chat-intro")?.remove();

    const message = document.createElement("div");

    message.classList.add("chat-message");

    if (role === "user") {
        message.classList.add("user-message");
    } else {
        message.classList.add("assistant-message");
    }

    message.textContent = content;

    // Insert before the form only if it belongs to this container.
    if (chatForm && chatForm.parentElement === container) {
        container.insertBefore(message, chatForm);
    } else {
        // If the form is outside the container, append the message.
        container.appendChild(message);
    }

    return message;
}

// =====================================
// OPEN PREVIOUS CONVERSATION
// =====================================

async function openConversation(conversationId) {
    try {
        const response = await authFetch(
            `${API_URL}/api/chat/conversations/${conversationId}`
        );

        const data = await response.json();

        console.log("Opened conversation:", data);

        if (!response.ok) {
            throw new Error(
                data.detail || "Unable to open conversation."
            );
        }

        const container = $("chatMessages");

        if (!container) {
            throw new Error("Chat messages container not found.");
        }

        // Support the backend's nested conversation response.
        const conversation = data.conversation || data;

        window.currentConversationId =
            conversation.id || conversationId;

        // Clear previous messages, but preserve the form.
        container.querySelectorAll(".chat-message").forEach(message => {
            message.remove();
        });

        container.querySelector(".chat-intro")?.remove();

        const messages = data.messages || [];

        if (messages.length === 0) {
            const intro = document.createElement("div");

            intro.className = "chat-intro";

            intro.innerHTML = `
                <div class="chat-avatar">
                    <i class="bi bi-heart-pulse-fill"></i>
                </div>
                <div>
                    <strong>MedTrack Assistant</strong>
                    <p>This conversation is empty. Send a message to begin.</p>
                </div>
            `;

            const chatForm = $("chatForm");

            if (chatForm && chatForm.parentElement === container) {
                container.insertBefore(intro, chatForm);
            } else {
                container.appendChild(intro);
            }

        } else {
            messages.forEach(message => {
                addChatMessage(message.role, message.content);
            });
        }

        await loadConversations();

        $("chat").scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {
        console.error("Open conversation error:", error);
        alert(error.message);
    }
}

// =====================================
// NEW CONVERSATION
// =====================================

function startNewConversation() {
    if (!getToken()) {
        openLogin();
        return;
    }

    clearChat();
    loadConversations();

    $("chat").scrollIntoView({
        behavior: "smooth"
    });
}

$("newChatBtn")?.addEventListener("click", startNewConversation);

// =====================================
// RESTORE SESSION
// =====================================

async function restoreSession() {
    const token = getToken();

    if (!token) {
        clearHistory();
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Session expired.");
        }

        const user = await response.json();

        updateUserInterface(user);

        await loadConversations();

    } catch (error) {
        logoutUser();
    }
}

// =====================================
// SYMPTOM SUGGESTIONS
// =====================================

document.querySelectorAll(".symptom-chip").forEach(chip => {
    chip.addEventListener("click", () => {
        const symptomInput = $("symptomInput");

        const symptom = chip.dataset.symptom ||
            chip.textContent.trim();

        symptomInput.value = symptom;
        symptomInput.focus();
    });
});

// =====================================
// SYMPTOM CHECKER
// =====================================

$("symptomForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    if (!getToken()) {
        openLogin();
        return;
    }

    const form = $("symptomForm");
    const button = form.querySelector("button[type='submit']");

    const symptoms = $("symptomInput").value.trim();
    const duration = $("duration").value;
    const severity = $("severity").value;

    button.disabled = true;
    button.textContent = "Saving symptoms...";

    try {
        const response = await authFetch(
            `${API_URL}/api/symptoms/check`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    symptoms,
                    duration,
                    severity
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.detail || "Unable to save symptoms."
            );
        }

        let responseBox = $("symptomResponse");

        if (!responseBox) {
            responseBox = document.createElement("div");
            responseBox.id = "symptomResponse";
            responseBox.className = "mt-4 p-3 rounded";
            form.appendChild(responseBox);
        }

        responseBox.textContent = result.message;

    } catch (error) {
        alert(error.message);

    } finally {
        button.disabled = false;
        button.innerHTML =
            'Submit symptoms <i class="bi bi-arrow-right ms-2"></i>';
    }
});

// =====================================
// AI CHAT
// =====================================

function attachChatFormListener() {
    const chatForm = $("chatForm");

    if (!chatForm || chatForm.dataset.listenerAttached === "true") {
        return;
    }

    chatForm.dataset.listenerAttached = "true";

    chatForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (!getToken()) {
            openLogin();
            return;
        }

        const input = $("chatInput");
        const message = input.value.trim();

        if (!message) return;

        const button = chatForm.querySelector("button[type='submit']");

        button.disabled = true;

        // Display the user's message immediately.
        const userMessage = addChatMessage("user", message);

        if (!userMessage) {
            button.disabled = false;
            return;
        }

        input.value = "";

        // Display a temporary loading message.
        const loadingMessage = addChatMessage(
            "assistant",
            "MedTrack is thinking..."
        );

        try {
            const response = await authFetch(`${API_URL}/api/chat/`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    message,
                    conversation_id: window.currentConversationId
                })
            });

            const result = await response.json();

            console.log("AI chat response:", result);

            if (!response.ok) {
                throw new Error(
                    result.detail || "Unable to get a response."
                );
            }

            if (!result.reply) {
                throw new Error(
                    "The assistant returned an empty response."
                );
            }

            window.currentConversationId = result.conversation_id;

            loadingMessage.textContent = result.reply;

            await loadConversations();

        } catch (error) {
            console.error("AI chat error:", error);

            if (loadingMessage) {
                loadingMessage.textContent =
                    "Sorry, I couldn't get a response. " + error.message;
            }

        } finally {
            button.disabled = false;
            input.focus();
        }
    });
}

// Attach the chat form listener.
attachChatFormListener();

// =====================================
// START APPLICATION
// =====================================

restoreSession();
