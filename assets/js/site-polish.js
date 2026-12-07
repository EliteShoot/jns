(() => {
    const launcher = document.querySelector('#support-tab');
    const panel = document.querySelector('#support-box');
    const close = document.querySelector('#support-close');
    const log = document.querySelector('#chat-area');
    const quickActions = document.querySelector('#quick-actions');
    const form = document.querySelector('#chat-input-bar');
    const input = document.querySelector('#chatInput');
    const sendButton = document.querySelector('#chatSend');
    const status = document.querySelector('#chat-status');
    const endpoint = 'https://jns-j4bb.onrender.com/api';

    let sessionId = crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16)).join("-");
    try {
        sessionId = sessionStorage.getItem('chatSession') || sessionId;
        sessionStorage.setItem('chatSession', sessionId);
    } catch {
        // The current page can still use its in-memory session.
    }
    let name = '';
    let firstQuestion = '';
    let sending = false;
    let chatStarted = false;

    function openChat(open) {
        panel.hidden = !open;
        launcher.setAttribute('aria-expanded', String(open));
        launcher.style.left = open ? '-42px' : '';
        if (open) {
            close.focus();
            log.scrollTop = log.scrollHeight;
        } else {
            launcher.focus();
        }
    }

    function appendMessage(text, sender, outgoing = false) {
        const bubble = document.createElement('div');
        bubble.className = outgoing ? 'user-bubble' : 'bot-bubble';
        const label = document.createElement('div');
        label.className = 'message-header';
        label.textContent = sender;
        bubble.append(label, document.createTextNode(text));
        log.append(bubble);
        log.scrollTop = log.scrollHeight;
    }

    async function sendMessage(value) {
        if (!value || sending) return;
        status.textContent = '';
        quickActions.hidden = true;
        if (!name && !firstQuestion) {
            firstQuestion = value;
            appendMessage(value, 'You', true);
            appendMessage('What name should our team use when replying?', 'J&S Support');
            input.value = '';
            input.placeholder = 'Your name';
            input.maxLength = 80;
            input.focus();
            return;
        }

        sending = true;
        input.readOnly = true;
        sendButton.disabled = true;
        status.textContent = 'Sending…';
        const message = name ? value : firstQuestion;

        try {
            const response = await fetch(endpoint + '/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId, name: name || value, message }),
                signal: AbortSignal.timeout(20000)
            });
            if (!response.ok || !(await response.json()).success) {
                throw new Error('Support did not confirm the message');
            }
            appendMessage(value, 'You', true);
            if (!name) {
                name = value;
                firstQuestion = '';
                appendMessage('Thanks. Your message was sent to our team.', 'J&S Support');
            }
            input.value = '';
            input.placeholder = 'Type a message…';
            input.maxLength = 1024;
            status.textContent = '';
            if (!chatStarted) {
                chatStarted = true;
                pollReplies();
            }
        } catch {
            status.textContent = 'Delivery couldn’t be confirmed. You can retry or call (313) 757-0019.';
        } finally {
            input.readOnly = false;
            sendButton.disabled = false;
            sending = false;
            if (!panel.hidden) input.focus();
        }
    }

    async function pollReplies() {
        if (!document.hidden && !panel.hidden) {
            try {
                const response = await fetch(endpoint + '/messages/' + encodeURIComponent(sessionId), {
                    cache: 'no-store',
                    signal: AbortSignal.timeout(10000)
                });
                if (response.ok) {
                    const messages = await response.json();
                    if (Array.isArray(messages)) {
                        for (const message of messages) {
                            if (typeof message.text === 'string') {
                                appendMessage(message.text, message.sender || 'J&S Support');
                            }
                        }
                    }
                }
            } catch {
                // A temporary connection issue will be retried on the next poll.
            }
        }
        window.setTimeout(pollReplies, 3000);
    }

    launcher.addEventListener('click', () => openChat(true));
    close.addEventListener('click', () => openChat(false));
    panel.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') openChat(false);
    });
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        sendMessage(input.value.trim());
    });
    quickActions.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (button) sendMessage(button.textContent.trim());
    });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const videos = document.querySelectorAll('.fleet-video');
    const playback = new IntersectionObserver((entries) => {
        for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) {
                target.pause();
                continue;
            }
            const source = target.querySelector('source');
            if (!source.hasAttribute('src')) {
                source.src = source.dataset.src;
                target.load();
                if (!reducedMotion.matches) target.play().catch(() => {});
            }
        }
    }, { threshold: 0.4 });
    videos.forEach(video => playback.observe(video));

    const offer = document.querySelector('#jsaOverlay');
    const chauffeur = document.querySelector('#chauffeurModal');
    for (const dialog of [offer, chauffeur]) {
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) dialog.close();
        });
    }
    document.querySelector('#jsaClose').addEventListener('click', () => offer.close());
    offer.querySelector('.jsaPrimary').addEventListener('click', () => offer.close());

    function showOffer() {
        if (!panel.hidden || chauffeur.open || document.hidden) {
            window.setTimeout(showOffer, 10000);
            return;
        }
        try {
            if (localStorage.getItem('jsaOfferSeen')) return;
            localStorage.setItem('jsaOfferSeen', 'true');
        } catch {
            // The offer still opens this visit when storage is blocked.
        }
        offer.showModal();
    }
    window.setTimeout(showOffer, 20000);

    function enhanceChauffeurControls() {
        for (const control of chauffeur.querySelectorAll('div.choice-card[onclick], div.back-btn[onclick]')) {
            control.setAttribute('role', 'button');
            control.tabIndex = 0;
        }
    }
    chauffeur.addEventListener('keydown', (event) => {
        if (event.target.matches('div[role="button"]') && ['Enter', ' '].includes(event.key)) {
            event.preventDefault();
            event.target.click();
        }
    });
    new MutationObserver(enhanceChauffeurControls).observe(
        document.querySelector('#chauffeurStep'), { childList: true }
    );
})();
