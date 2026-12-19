import WbBaseComponent from './WbBaseComponent.js';
import { toSafeNumber } from './utils.js';
import { planBoxLayout } from '../../lib/box-layout.js';

export default class WbBox extends WbBaseComponent {
    static get observedAttributes() {
        return ['num'];
    }

    render() {
        const num = toSafeNumber(this.getAttribute('num'), 6);
        const layout = planBoxLayout(this._source, num);
        this.className = layout.className;
        this.style.setProperty('--wb-box-cols', String(layout.cols));
        this.innerHTML = layout.html;
    }
}
