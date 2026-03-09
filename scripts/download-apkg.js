// This script will be run in the browser console to download .apkg files
// It navigates to each deck page and clicks the download button with delays

const deckIds = DECK_IDS_PLACEHOLDER;

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function downloadDeck(id, index) {
  console.log(`[${index+1}/${deckIds.length}] Downloading deck ${id}...`);
  
  // Navigate to the deck page
  window.location.href = `https://ankiweb.net/shared/info/${id}`;
  
  // Wait for page to load
  await sleep(3000);
  
  // Find and click the download button
  const buttons = document.querySelectorAll('button');
  for (const btn of buttons) {
    if (btn.textContent.includes('Download')) {
      btn.click();
      console.log(`  Clicked download for ${id}`);
      await sleep(2000);
      return true;
    }
  }
  console.log(`  No download button found for ${id}`);
  return false;
}
