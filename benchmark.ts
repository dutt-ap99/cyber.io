import * as cheerio from 'cheerio';
import { performance } from 'perf_hooks';

// Generate a large HTML body
let html = '<html><body>';
for (let i = 0; i < 100000; i++) {
  html += '<p>This is some text with   spaces and \n newlines. </p>';
}
html += '</body></html>';

const $ = cheerio.load(html);
$('script, style').remove();
const text = $('body').text();

console.log("String length:", text.length);

const startOriginal = performance.now();
for (let i = 0; i < 10; i++) {
  const textContent = text.replace(/\s+/g, ' ').trim().slice(0, 10000);
}
const endOriginal = performance.now();
console.log("Original Time:", endOriginal - startOriginal, "ms");


const startOptimized = performance.now();
for (let i = 0; i < 10; i++) {
  const textContent = text.slice(0, 10000).replace(/\s+/g, ' ').trim();
}
const endOptimized = performance.now();
console.log("Optimized Time:", endOptimized - startOptimized, "ms");
