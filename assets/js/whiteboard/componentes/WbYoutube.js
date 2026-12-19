import WbBaseComponent from './WbBaseComponent.js';
import { escapeHtml, toSafeNumber, youtubeIdFrom } from './utils.js';

export default class WbYoutube extends WbBaseComponent {
    static get observedAttributes() {
        return ['videoid', 'id', 'title', 'width', 'height'];
    }

    render() {
        const id = youtubeIdFrom(this.getAttribute('videoid') || this.getAttribute('id') || '');
        const title = this.getAttribute('title') || 'YouTube';
        const width = toSafeNumber(this.getAttribute('width'), 480);
        const height = toSafeNumber(this.getAttribute('height'), 320);

        if (!id) {
            this.innerHTML = 'Id not found';
            return;
        }

        this.innerHTML =
            `<div class="wb-youtube">` +
            `<button type="button" class="wb-youtube-play" aria-label="Reproducir ${escapeHtml(title)}">` +
            `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="">` +
            `<span class="wb-youtube-icon" aria-hidden="true"></span>` +
            `</button>` +
            `</div>`;

        this.querySelector('.wb-youtube-play')?.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.play(id, title, width, height);
        });
    }

    play(id, title, width, height) {
        const wrap = this.querySelector('.wb-youtube');
        if (!wrap) return;
        wrap.innerHTML =
            `<iframe width="${width}" height="${height}" src="https://www.youtube.com/embed/${id}?autoplay=1" title="${escapeHtml(title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    }
}
