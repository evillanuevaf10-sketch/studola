import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

const DOWNLOAD_DIR = '/home/ubuntu/medola/apkg_downloads';
const RATINGS_FILE = '/home/ubuntu/medola/scraped_decks/deck_ratings_detail.json';

// All deck IDs to download (sorted by size, smallest first)
const deckIds = [
  "876019906","19895586","1220822549","1981358266","1412776191","1195515640",
  "1926598236","219265283","1665954913","1150643209","1862654683","1347764519",
  "997257940","16414430","1336893392","320054891","2112578055","1310490434",
  "2060571881","1484747822","318054938","534019156","1588541422","1341099484",
  "1640951423","2049995806","425356489","1047767045","14195259","652059919",
  "257104753","1667065677","1038083840","40997950","693618685","1022264668",
  "2140715944","1664211910","1741162681","1504200766","1540959219","284360018",
  "989942474","1698601960","783831938","372558582","1164658687","32260938",
  "1632318676"
];

// Skip IDs we already have
const alreadyDownloaded = new Set();
for (const f of fs.readdirSync(DOWNLOAD_DIR)) {
  const id = f.replace('.apkg', '');
  alreadyDownloaded.add(id);
}
console.log(`Already have: ${[...alreadyDownloaded].join(', ')}`);

const toDownload = deckIds.filter(id => !alreadyDownloaded.has(id));
console.log(`Need to download: ${toDownload.length} decks`);

const ratings = {};
if (fs.existsSync(RATINGS_FILE)) {
  Object.assign(ratings, JSON.parse(fs.readFileSync(RATINGS_FILE, 'utf-8')));
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForDownload(id) {
  const target = path.join(DOWNLOAD_DIR, id);
  const maxWait = 300000; // 5 min max per deck
  const start = Date.now();
  
  while (Date.now() - start < maxWait) {
    // Check if the file exists (without .apkg extension since AnkiWeb downloads with just the ID)
    const files = fs.readdirSync(DOWNLOAD_DIR);
    const downloaded = files.find(f => f === id || f === `${id}.apkg`);
    const downloading = files.find(f => f.includes('.crdownload'));
    
    if (downloaded && !downloading) {
      // Rename to .apkg if needed
      const fullPath = path.join(DOWNLOAD_DIR, downloaded);
      if (!downloaded.endsWith('.apkg')) {
        fs.renameSync(fullPath, fullPath + '.apkg');
      }
      return true;
    }
    
    await sleep(2000);
  }
  return false;
}

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: '/usr/bin/chromium-browser',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1280, height: 800 }
  });
  
  const page = await browser.newPage();
  
  // Set download behavior
  const client = await page.createCDPSession();
  await client.send('Page.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: DOWNLOAD_DIR
  });
  
  // Login first
  console.log('Logging in...');
  await page.goto('https://ankiweb.net/account/login', { waitUntil: 'networkidle2' });
  await sleep(2000);
  
  await page.type('input[type="text"]', 'evillanuevaf10@gmail.com');
  await page.type('input[type="password"]', 'Evf123no');
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Log In'));
    if (btn) btn.click();
  });
  await sleep(5000);
  
  console.log('Logged in. Starting downloads...\n');
  
  let successCount = 0;
  let failCount = 0;
  
  for (let i = 0; i < toDownload.length; i++) {
    const id = toDownload[i];
    console.log(`[${i + 1}/${toDownload.length}] Downloading deck ${id}...`);
    
    try {
      await page.goto(`https://ankiweb.net/shared/info/${id}`, { waitUntil: 'networkidle2', timeout: 30000 });
      await sleep(3000);
      
      // Extract title and ratings
      const deckInfo = await page.evaluate(() => {
        const h1 = document.querySelector('h1');
        const title = h1 ? h1.textContent.trim().replace(' - AnkiWeb', '') : 'Unknown';
        
        // Find thumbs up/down numbers - they're in the header area
        const headerArea = h1?.parentElement;
        const allText = headerArea?.textContent || '';
        
        // The rating numbers are typically displayed as "👍 N 👎 M" pattern
        // But in the DOM they might be separate elements
        let thumbsUp = 0, thumbsDown = 0;
        const spans = document.querySelectorAll('span');
        const numbers = [];
        spans.forEach(s => {
          const n = parseInt(s.textContent.trim());
          if (!isNaN(n) && n >= 0 && n < 10000) numbers.push(n);
        });
        
        // Usually the first two numbers near the title are thumbs up and down
        if (numbers.length >= 2) {
          thumbsUp = numbers[0];
          thumbsDown = numbers[1];
        }
        
        // Get description and size info
        const sizeText = document.querySelector('h1 + div')?.textContent || '';
        
        return { title, thumbsUp, thumbsDown, sizeText };
      });
      
      console.log(`  Title: ${deckInfo.title}`);
      console.log(`  Ratings: 👍${deckInfo.thumbsUp} 👎${deckInfo.thumbsDown}`);
      
      ratings[id] = {
        title: deckInfo.title,
        thumbsUp: deckInfo.thumbsUp,
        thumbsDown: deckInfo.thumbsDown,
        sizeText: deckInfo.sizeText
      };
      
      // Click download button
      const downloaded = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Download'));
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      });
      
      if (downloaded) {
        // Wait for download to complete
        const success = await waitForDownload(id);
        if (success) {
          console.log(`  ✓ Downloaded successfully`);
          successCount++;
        } else {
          console.log(`  ✗ Download timed out`);
          failCount++;
        }
      } else {
        console.log(`  ✗ No download button found`);
        failCount++;
      }
      
      // Save ratings after each deck
      fs.writeFileSync(RATINGS_FILE, JSON.stringify(ratings, null, 2));
      
    } catch (err) {
      console.log(`  ✗ Error: ${err.message}`);
      failCount++;
    }
    
    // Small delay between downloads
    await sleep(1000);
  }
  
  console.log(`\n=== COMPLETE ===`);
  console.log(`Downloaded: ${successCount}, Failed: ${failCount}`);
  console.log(`Total .apkg files: ${fs.readdirSync(DOWNLOAD_DIR).filter(f => f.endsWith('.apkg')).length}`);
  
  await browser.close();
})();
