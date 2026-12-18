let aboutRequest;
export function prepareAbout() {
  aboutRequest ??= fetch('/about/').then(async response => {
    if (!response.ok) throw new Error('Could not open About Us. Please try again.');
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const content = doc.querySelector('main.about');
    if (!content) throw new Error('About Us is unavailable.');
    return content;
  }).catch(error => { aboutRequest = null; throw error; });
  return aboutRequest;
}
export function mountAbout(main, content) {
  const wrapper = document.createElement('div');
  wrapper.className = 'about';
  wrapper.append(...Array.from(content.childNodes, node => node.cloneNode(true)));
  const portal = wrapper.querySelector('.about-section .btn');
  if (portal) portal.href = '#/';
  main.replaceChildren(wrapper);
}
if (/^\/about\/?(?:index\.html)?$/.test(location.pathname)) {
  location.replace('/' + location.search + '#/about');
}
