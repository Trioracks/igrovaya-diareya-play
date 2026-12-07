(() => {
  function create(screen) {
    const menu = screen.querySelector('.continue-menu');
    const heading = menu.querySelector('h2');
    const [score, counter] = menu.querySelectorAll('.continue-stats strong');
    const [retry, exit] = menu.querySelectorAll('.continue-options button');

    function select(button) {
      retry.dataset.selected = String(button === retry);
      exit.dataset.selected = String(button === exit);
    }

    retry.addEventListener('focus', () => select(retry));
    exit.addEventListener('focus', () => select(exit));
    screen.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === 'ArrowUp' || event.code === 'ArrowDown') {
        event.preventDefault();
        event.stopPropagation();
        (retry.hidden || event.code === 'ArrowDown' ? exit : retry).focus({ preventScroll: true });
      } else if (event.code === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        exit.click();
      }
    });

    function show(points, remaining = null, title = 'Жизни закончились') {
      heading.textContent = title;
      score.textContent = String(points).padStart(4, '0');
      counter.parentElement.hidden = remaining === null;
      if (remaining !== null) counter.textContent = String(remaining).padStart(2, '0');
      retry.hidden = retry.disabled = remaining === 0;
      const selected = retry.hidden ? exit : retry;
      select(selected);
      selected.focus({ preventScroll: true });
    }

    return { show };
  }

  window.GameContinue = { create };
})();
