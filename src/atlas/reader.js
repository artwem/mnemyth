'use strict';

globalThis.AtlasReader = (() => {
  // The atlas counts every <p>, including empty ones, titles and verse.
  // navigate uses p.p1 or a zero-based block from the full-text search.
  function target(address, body, searchBlocks) {
    const {book, file, p} = address;
    const node = body.querySelectorAll('p')[p - 1];
    if (!node) return null;
    const path = 'OPS/' + file;
    if (node.matches('p.p1')) {
      const index = [...body.querySelectorAll('p.p1')].indexOf(node);
      return {book, file:path, p:index + 1, hit:null};
    }
    // renderNode collapses an entire text-only title into one heading.
    const index = searchBlocks(body).findIndex(block => block === node || block.contains(node));
    return index < 0 ? null : {book, file:path, p:null, hit:{index, terms:[]}};
  }

  async function resolve(address, edition, searchBlocks) {
    if (!address || !edition?.exact || address.book !== edition.key ||
        !Number.isSafeInteger(address.p) || address.p < 1 ||
        !/^ch\d+(?:-\d+)?\.xhtml$/.test(address.file)) return null;
    const path = 'OPS/' + address.file;
    if (!edition.zip.entries.has(path)) return null;
    const source = await edition.zip.text(path);
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    const body = doc.querySelector('body');
    return body && !doc.querySelector('parsererror') ? target(address, body, searchBlocks) : null;
  }

  return {resolve};
})();
