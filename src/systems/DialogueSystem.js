import { ACTIONS } from './Settings.js';

export class DialogueSystem {
    constructor(game) {
        this.game = game;
        this.isVisible = false;
        this.pages = [];
        this.pageIndex = 0;
        this.visibleLetters = 0;
        this.letterTime = 0;
        this.transitionTime = 0;
        this.onComplete = null;

        this.container = document.createElement('div');
        this.container.className = 'dialogue-container';
        this.container.style.display = 'none';
        this.frame = document.createElement('div');
        this.frame.className = 'alert-bg';
        this.window = document.createElement('div');
        this.window.className = 'dialogue-window';
        this.currentText = document.createElement('div');
        this.currentText.className = 'dialogue-page';
        this.window.appendChild(this.currentText);
        this.container.append(this.frame, this.window);
        document.getElementById('ui-layer')?.appendChild(this.container);
    }

    show(pages, onComplete = null) {
        if (!pages?.length) return;
        this.pages = pages;
        this.pageIndex = 0;
        this.visibleLetters = 0;
        this.letterTime = 0;
        this.transitionTime = 0;
        this.onComplete = onComplete;
        this.letters = this.renderPage(this.currentText, pages[0]);
        this.currentText.style.transform = '';
        this.container.style.display = 'block';
        this.isVisible = true;
    }

    handleInput(event) {
        const action = this.game.settings.getAction(event.code);
        if (event.repeat || (action !== ACTIONS.PICK_UP && action !== ACTIONS.INTERACT)) return;
        event.preventDefault();
        if (this.transitionTime > 0) return;
        if (this.visibleLetters < this.letters.length) {
            this.revealThrough(this.letters.length);
        } else if (this.pageIndex + 1 < this.pages.length) {
            this.advance();
        } else {
            this.close();
        }
    }

    advance() {
        const outgoing = this.currentText;
        const incoming = document.createElement('div');
        incoming.className = 'dialogue-page dialogue-page-incoming';
        this.pageIndex++;
        this.letters = this.renderPage(incoming, this.pages[this.pageIndex]);
        this.window.appendChild(incoming);
        this.incomingText = incoming;
        this.visibleLetters = 0;
        this.letterTime = 0;
        this.transitionTime = 180;
        requestAnimationFrame(() => {
            outgoing.classList.add('dialogue-page-outgoing');
            incoming.classList.remove('dialogue-page-incoming');
        });
    }

    renderPage(element, page) {
        const copy = document.createElement('div');
        copy.className = 'dialogue-copy';
        const letters = [];
        for (const token of page.match(/\S+|\s+/gu) || []) {
            const group = document.createElement('span');
            group.className = /\S/u.test(token) ? 'dialogue-word' : 'dialogue-space';
            for (const character of token) {
                const letter = document.createElement('span');
                letter.textContent = character;
                letter.style.visibility = 'hidden';
                group.appendChild(letter);
                letters.push(letter);
            }
            copy.appendChild(group);
        }
        element.replaceChildren(copy);
        return letters;
    }

    revealThrough(count) {
        for (let i = this.visibleLetters; i < count; i++) {
            this.letters[i].style.visibility = 'visible';
        }
        this.visibleLetters = count;
    }

    update(dt) {
        if (!this.isVisible) return;
        const alert = this.game.alertSystem;
        if (alert.framesLoaded && alert.frames[alert.currentFrame]) {
            this.frame.style.borderImageSource = `url(${alert.frames[alert.currentFrame]})`;
        }
        alert.animationTimer += dt;
        if (alert.framesLoaded && alert.animationTimer >= alert.frameTime) {
            alert.animationTimer = 0;
            alert.currentFrame = (alert.currentFrame + 1) % alert.frames.length;
        }

        if (this.transitionTime > 0) {
            this.transitionTime = Math.max(0, this.transitionTime - dt);
            if (this.transitionTime === 0) {
                this.currentText.remove();
                this.currentText = this.incomingText;
                this.incomingText = null;
                this.currentText.classList.remove('dialogue-page-outgoing');
            }
            return;
        }

        if (this.visibleLetters < this.letters.length) {
            this.letterTime += dt;
            const next = Math.min(this.letters.length, this.visibleLetters + Math.floor(this.letterTime / 18));
            if (next !== this.visibleLetters) {
                this.revealThrough(next);
                this.letterTime %= 18;
            }
        }
    }

    close() {
        this.isVisible = false;
        this.container.style.display = 'none';
        this.window.replaceChildren(this.currentText);
        this.currentText.className = 'dialogue-page';
        const onComplete = this.onComplete;
        this.onComplete = null;
        onComplete?.();
    }
}
