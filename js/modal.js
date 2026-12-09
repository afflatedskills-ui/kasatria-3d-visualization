import { formatCurrency, getInitials } from './data.js';

/**
 * Accessible profile detail modal triggered when clicking a 3D person tile.
 */
export class ProfileModal {
  constructor() {
    this.modalEl = document.getElementById('detail-modal');
    this.closeBtn = document.getElementById('modal-close-btn');
    this.avatarWrapEl = document.getElementById('modal-avatar-wrap');
    this.avatarEl = document.getElementById('modal-avatar');
    this.initialsEl = document.getElementById('modal-avatar-initials');
    this.nameEl = document.getElementById('modal-name');
    this.metaEl = document.getElementById('modal-meta');
    this.netWorthEl = document.getElementById('modal-networth');
    this.tierEl = document.getElementById('modal-tier');
    this.interestEl = document.getElementById('modal-interest');
    this.ageCountryEl = document.getElementById('modal-age-country');

    this.avatarEl.addEventListener('error', () => {
      this.avatarEl.style.display = 'none';
      this.initialsEl.style.display = 'block';
    });

    this.closeBtn.addEventListener('click', () => this.close());
    this.modalEl.addEventListener('click', (event) => {
      if (event.target === this.modalEl) {
        this.close();
      }
    });
  }

  open(person, tier) {
    this.avatarWrapEl.style.borderColor = tier.color;
    this.initialsEl.textContent = getInitials(person.name);

    if (person.photo) {
      this.avatarEl.style.display = 'block';
      this.initialsEl.style.display = 'none';
      this.avatarEl.src = person.photo;
      this.avatarEl.alt = person.name;
    } else {
      this.avatarEl.style.display = 'none';
      this.initialsEl.style.display = 'block';
    }

    this.nameEl.textContent = person.name;
    this.metaEl.textContent = `${person.country} · Age ${person.age}`;
    this.netWorthEl.textContent = formatCurrency(person.netWorth);
    this.tierEl.textContent = tier.label;
    this.tierEl.style.color = tier.color;
    this.interestEl.textContent = person.interest;
    this.ageCountryEl.textContent = `${person.age} yrs / ${person.country}`;

    this.modalEl.classList.add('open');
  }

  close() {
    this.modalEl.classList.remove('open');
  }
}
