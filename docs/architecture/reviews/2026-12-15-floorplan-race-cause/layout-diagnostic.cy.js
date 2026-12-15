// Diagnostic only: records, frame by frame, the height of every block above the floor-plan card
// (each previous sibling at each level up to the scrolling ancestor) and the card's top relative
// to that ancestor, plus the XHR timings. Same stubs as floorplan-list.cy.ts's first test.
const TOKEN = 'BkAw8Mqy';
const ORDER_ID = 63589;
const OUTPUT_DIRECTORY = '/tmp/claude-1000/s/048065412550/scratchpad/diag/out';

const floorplan = (id, displayPosition) => ({
  id, orderId: ORDER_ID, orderToken: TOKEN, s3Bucket: 'insgt',
  s3Key: `floorplans/${ORDER_ID}/${id}.jpg`, displayPosition, levelType: 0, withDimensions: false,
});

function installSampler(win) {
  const samples = [];
  const previousHeights = new Map();
  let previousCardTop = null;
  const start = win.performance.now();

  const describe = element => {
    const tag = element.tagName.toLowerCase();
    const dataCy = element.getAttribute('data-cy');
    const className = (element.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, 3).join('.');
    return dataCy ? `${tag}[data-cy=${dataCy}]` : className ? `${tag}.${className}` : tag;
  };

  const scrollingAncestor = element => {
    for (let node = element.parentElement; node; node = node.parentElement) {
      const overflowY = win.getComputedStyle(node).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') { return node; }
    }
    return null;
  };

  const tick = () => {
    const elapsed = Math.round(win.performance.now() - start);
    const card = win.document.querySelector('[data-cy="floorplan-list"]');
    if (card) {
      const container = scrollingAncestor(card);
      const containerRect = container ? container.getBoundingClientRect() : { top: 0, bottom: win.innerHeight };
      const cardTop = Math.round(card.getBoundingClientRect().top - containerRect.top);
      if (cardTop !== previousCardTop) {
        samples.push({ elapsed, kind: 'card', cardTop, containerHeight: Math.round(containerRect.bottom - containerRect.top), container: container ? describe(container) : 'window' });
        previousCardTop = cardTop;
      }
      let depth = 0;
      for (let node = card; node && node !== container; node = node.parentElement, depth += 1) {
        for (let sibling = node.previousElementSibling, index = 0; sibling; sibling = sibling.previousElementSibling, index += 1) {
          const key = `${depth}:${describe(node)}<-${index}:${describe(sibling)}`;
          const height = Math.round(sibling.getBoundingClientRect().height);
          if (previousHeights.get(key) !== height) {
            samples.push({ elapsed, kind: 'block', key, from: previousHeights.get(key) ?? null, to: height });
            previousHeights.set(key, height);
          }
          sibling.querySelectorAll(':scope > * > *').forEach((grandchild, grandchildIndex) => {
            const grandchildKey = `${key} >> ${grandchildIndex}:${describe(grandchild)}`;
            const grandchildHeight = Math.round(grandchild.getBoundingClientRect().height);
            if (previousHeights.get(grandchildKey) !== grandchildHeight) {
              samples.push({ elapsed, kind: 'block', key: grandchildKey, from: previousHeights.get(grandchildKey) ?? null, to: grandchildHeight });
              previousHeights.set(grandchildKey, grandchildHeight);
            }
          });
        }
      }
    }
    if (elapsed < 6000) { win.requestAnimationFrame(tick); }
  };
  win.requestAnimationFrame(tick);
  win.__layoutSamples = samples;
  win.__samplerStart = Math.round(start);
}

describe('Floor plan layout diagnostic', () => {
  beforeEach(() => {
    cy.loginAsAdmin();
  });

  it('records the layout around the floor-plan card', () => {
    cy.intercept('GET', '**/floorplans?*', {
      body: { data: [floorplan(1, 0), floorplan(2, 1)], metadata: { totalCount: 2, page: 1, pageCount: 1, perPage: 25, pageMin: 1, pageMax: 2 } },
    }).as('getFloorplans');
    cy.intercept('GET', `**/orders/${TOKEN}*`, request => {
      request.continue(response => {
        response.body = { ...response.body, id: ORDER_ID, token: TOKEN, processingType: 1, locked: false, floorplanPublished: false };
      });
    }).as('getOrder');

    const orderUrlsDelay = Number(Cypress.env('DIAG_ORDER_URLS_DELAY') || 0);
    cy.intercept('GET', '**/order_urls?*', request => {
      request.on('response', response => {
        response.setDelay(orderUrlsDelay);
        Cypress.env('DIAG_ORDER_URLS_ROWS', Array.isArray(response.body?.data) ? response.body.data.length : String(typeof response.body));
      });
    }).as('getOrderUrls');
    cy.visit(`/#/orders/${TOKEN}/edit`, { onBeforeLoad: win => win.performance.setResourceTimingBufferSize(10000), onLoad: installSampler });
    cy.wait('@getOrder');
    cy.wait('@getFloorplans');
    cy.wait(6500);

    cy.window().then(win => {
      const navigationStart = 0;
      const requests = win.performance.getEntriesByType('resource')
        .filter(entry => entry.initiatorType === 'xmlhttprequest' || entry.initiatorType === 'fetch')
        .map(entry => ({ url: entry.name.replace(/^https?:\/\/[^/]+/, ''), start: Math.round(entry.startTime - navigationStart), end: Math.round(entry.responseEnd - navigationStart) }));
      const run = Cypress.env('DIAG_RUN') || 'run';
      cy.writeFile(`${OUTPUT_DIRECTORY}/${run}.json`, { samples: win.__layoutSamples, requests, samplerStart: win.__samplerStart, orderUrlsDelay, orderUrlsRows: Cypress.env('DIAG_ORDER_URLS_ROWS') });
    });
  });
});
