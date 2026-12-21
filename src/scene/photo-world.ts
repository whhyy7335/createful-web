import { RECIPES } from '../data/content';
import { ISLANDS, type Destination } from '../data/islands';
import { LANDMARKS } from '../data/settlements';
import type { WorldCallbacks, WorldController } from './world';

// 无 WebGL 2 时，用已有实景图接入相同的星图、详情抽屉和时光机。
export function createPhotoWorld(container: HTMLElement, callbacks: WorldCallbacks): WorldController {
  const image = document.createElement('img');
  image.className = 'world-photo';
  image.draggable = false;
  const places = document.createElement('nav');
  places.className = 'world-places';
  places.setAttribute('aria-label', '主城地标');
  let destination: Destination = 'hub';
  let zoom = 1;

  function showPhoto(id: Destination) {
    const island = id === 'overview' ? ISLANDS.hub : ISLANDS[id];
    const recipe = RECIPES.find((game) => game.id === island.recipes[0]);
    image.src = recipe?.image ?? './images/lobby-aerial.webp';
    image.alt = island.name + '实景';
  }

  function focusLandmark(id: string | null) {
    const place = LANDMARKS.find((lm) => lm.id === id);
    callbacks.onSelectLandmark(place ?? null);
    if (place) {
      image.src = place.image;
      image.alt = place.name;
    } else {
      showPhoto(destination);
    }
  }

  function zoomBy(delta: number) {
    zoom = Math.min(2.5, Math.max(1, zoom - delta / 40));
    image.style.transform = 'scale(' + zoom + ')';
  }

  function focusIsland(id: Destination) {
    destination = id;
    places.hidden = id !== 'hub';
    zoom = 1;
    zoomBy(0);
    focusLandmark(null);
    callbacks.onDestination(id);
  }

  for (const place of LANDMARKS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = place.name;
    button.setAttribute('aria-label', place.name);
    const thumb = document.createElement('img');
    thumb.src = place.image;
    thumb.alt = '';
    button.appendChild(thumb);
    button.addEventListener('click', () => focusLandmark(place.id));
    places.appendChild(button);
  }
  container.classList.add('photo-world');
  container.replaceChildren(image, places);
  focusIsland('hub');

  return {
    focusIsland,
    focusLandmark,
    zoomBy,
    highlightRoute(id) {
      if (destination === 'overview') showPhoto(id ?? 'overview');
    },
    setTimeHour(hour) {
      const sun = Math.sin((hour - 6) * Math.PI / 12);
      image.style.setProperty('--photo-light', String(0.72 + 0.28 * sun));
    },
    setWinter(winter) {
      container.classList.toggle('is-winter', winter);
    },
    destroy() {
      container.classList.remove('photo-world', 'is-winter');
      container.replaceChildren();
    },
  };
}
