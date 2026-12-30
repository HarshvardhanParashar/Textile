export function countRecommendations(values) {
  const counts = new Map();
  values.forEach(value => {
    const recommendation = String(value || '').trim();
    if (!recommendation) return;
    const key = recommendation.toLowerCase();
    const existing = counts.get(key);
    if (existing) existing.count += 1;
    else counts.set(key, { value: recommendation, count: 1 });
  });
  return [...counts.values()].sort((left, right) =>
    right.count - left.count || left.value.localeCompare(right.value)
  );
}

export function bindRecommendationInput(inputId, dropdownId, getRecommendations) {
  const input = document.getElementById(inputId);
  const dropdown = document.getElementById(dropdownId);
  if (!input || !dropdown || input.dataset.recommendationsBound) return;

  input.dataset.recommendationsBound = 'true';
  let activeIndex = -1;
  const closeDropdown = () => {
    dropdown.classList.remove('is-visible');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    activeIndex = -1;
  };
  const renderDropdown = () => {
    const query = input.value.trim().toLowerCase();
    activeIndex = -1;
    input.removeAttribute('aria-activedescendant');
    dropdown.replaceChildren();
    if (!query) {
      closeDropdown();
      return;
    }

    const matches = getRecommendations()
      .filter(recommendation => recommendation.value.toLowerCase().includes(query))
      .slice(0, 8);
    if (!matches.length) {
      closeDropdown();
      return;
    }

    matches.forEach((recommendation, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.id = `${dropdownId}-option-${index}`;
      option.className = 'challan-recommendation-option';
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');

      const value = document.createElement('span');
      value.className = 'challan-recommendation-option-label';
      value.textContent = recommendation.value;
      option.appendChild(value);
      if (recommendation.count > 1) {
        const count = document.createElement('span');
        count.className = 'challan-recommendation-option-meta';
        count.textContent = `Used ${recommendation.count}×`;
        option.appendChild(count);
      }
      option.addEventListener('click', () => {
        input.value = recommendation.value;
        closeDropdown();
        input.focus();
      });
      dropdown.appendChild(option);
    });

    dropdown.classList.add('is-visible');
    input.setAttribute('aria-expanded', 'true');
  };
  const activateOption = (index) => {
    const options = [...dropdown.querySelectorAll('.challan-recommendation-option')];
    if (!options.length) return;
    activeIndex = (index + options.length) % options.length;
    options.forEach((option, optionIndex) => {
      const isActive = optionIndex === activeIndex;
      option.classList.toggle('is-active', isActive);
      option.setAttribute('aria-selected', String(isActive));
    });
    const activeOption = options[activeIndex];
    input.setAttribute('aria-activedescendant', activeOption.id);
    activeOption.scrollIntoView({ block: 'nearest' });
  };

  input.addEventListener('input', renderDropdown);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeDropdown();
    } else if (
      (event.key === 'ArrowDown' || event.key === 'ArrowUp')
      && dropdown.classList.contains('is-visible')
    ) {
      event.preventDefault();
      const count = dropdown.querySelectorAll('.challan-recommendation-option').length;
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = activeIndex === -1
        ? direction === 1 ? 0 : count - 1
        : activeIndex + direction;
      activateOption(nextIndex);
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      dropdown.querySelectorAll('.challan-recommendation-option')[activeIndex]?.click();
    }
  });
  document.addEventListener('click', event => {
    if (!input.contains(event.target) && !dropdown.contains(event.target)) closeDropdown();
  });
}
