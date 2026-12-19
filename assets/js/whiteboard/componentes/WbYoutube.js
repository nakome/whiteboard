import WbBaseComponent from './WbBaseComponent.js';
import { escapeHtml, toSafeNumber, youtubeIdFrom } from './utils.js';

export default class WbYoutube extends WbBaseComponent {
    static get observedAttributes() {
        return ['id', 'title', 'width', 'height'];
    }

    render() {
        const id = youtubeIdFrom(this.getAttribute('id') || '');
        const title = this.getAttribute('title') || '';
        const width = toSafeNumber(this.getAttribute('width'), 480);
        const height = toSafeNumber(this.getAttribute('height'), 320);

        if (!id) {
            this.innerHTML = 'Id not found';
            return;
        }

        this.innerHTML =
            `<div class="wb-youtube">` +
            `<iframe width="${width}" height="${height}" src="https://www.youtube.com/embed/${id}" title="${escapeHtml(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>` +
            `</div>`;
    }
}
