#!/usr/bin/env python3
"""Batch download .apkg files from AnkiWeb using Playwright."""

import asyncio
import json
import os
import re
import time

from playwright.async_api import async_playwright

DOWNLOAD_DIR = '/home/ubuntu/medola/apkg_downloads'
RATINGS_FILE = '/home/ubuntu/medola/scraped_decks/deck_ratings_detail.json'
DOWNLOAD_LIST = '/home/ubuntu/medola/scraped_decks/download_list.json'

# Load existing ratings
ratings = {}
if os.path.exists(RATINGS_FILE):
    with open(RATINGS_FILE) as f:
        ratings = json.load(f)

# Load deck list
with open(DOWNLOAD_LIST) as f:
    deck_list = json.load(f)

# Get already downloaded IDs
already_downloaded = set()
for f in os.listdir(DOWNLOAD_DIR):
    if f.endswith('.apkg'):
        already_downloaded.add(f.replace('.apkg', ''))

print(f"Already downloaded: {len(already_downloaded)} decks")
print(f"Total in list: {len(deck_list)} decks")

# Filter to only those not yet downloaded
to_download = [d for d in deck_list if d['id'] not in already_downloaded]
print(f"Remaining to download: {len(to_download)} decks")


async def download_deck(page, deck_id, deck_title, index, total):
    """Download a single deck and extract its rating info."""
    print(f"\n[{index}/{total}] {deck_title} (ID: {deck_id})")
    
    try:
        await page.goto(f'https://ankiweb.net/shared/info/{deck_id}', 
                        wait_until='networkidle', timeout=30000)
        await asyncio.sleep(2)
        
        # Extract rating info from the page
        info = await page.evaluate('''() => {
            const h1 = document.querySelector('h1');
            const title = h1 ? h1.textContent.trim() : 'Unknown';
            
            // The size/notes info is right below the title
            const sizeEl = h1 ? h1.nextElementSibling : null;
            const sizeText = sizeEl ? sizeEl.textContent.trim() : '';
            
            // Extract notes count from "Sample (from N notes)"
            const sampleH2 = [...document.querySelectorAll('h2')].find(h => h.textContent.includes('Sample'));
            const notesMatch = sampleH2 ? sampleH2.textContent.match(/(\d+) notes/) : null;
            const notes = notesMatch ? parseInt(notesMatch[1]) : 0;
            
            // Get thumbs up/down - they appear as numbers in the header area
            // The format is: title ... thumbUp_icon NUMBER thumbDown_icon NUMBER
            const headerParent = h1 ? h1.parentElement : null;
            let thumbsUp = 0, thumbsDown = 0;
            
            if (headerParent) {
                // Look for all text nodes and spans with numbers near the rating icons
                const allElements = headerParent.querySelectorAll('*');
                const numbers = [];
                allElements.forEach(el => {
                    if (el.children.length === 0) {
                        const n = parseInt(el.textContent.trim());
                        if (!isNaN(n) && n >= 0 && n < 100000) {
                            numbers.push(n);
                        }
                    }
                });
                // Usually last two numbers in the header are thumbs up and thumbs down
                if (numbers.length >= 2) {
                    thumbsUp = numbers[numbers.length - 2];
                    thumbsDown = numbers[numbers.length - 1];
                }
            }
            
            return { title, sizeText, notes, thumbsUp, thumbsDown };
        }''')
        
        print(f"  Title: {info['title']}")
        print(f"  Notes: {info['notes']}, Ratings: +{info['thumbsUp']} -{info['thumbsDown']}")
        
        # Save rating info
        ratings[deck_id] = {
            'title': info['title'],
            'thumbsUp': info['thumbsUp'],
            'thumbsDown': info['thumbsDown'],
            'notes': info['notes'],
            'sizeText': info['sizeText']
        }
        
        # Click download and wait for the file
        async with page.expect_download(timeout=120000) as download_info:
            await page.click('button:has-text("Download")')
        
        download = await download_info.value
        save_path = os.path.join(DOWNLOAD_DIR, f'{deck_id}.apkg')
        await download.save_as(save_path)
        
        file_size = os.path.getsize(save_path)
        print(f"  ✓ Downloaded ({file_size / 1024 / 1024:.1f} MB)")
        
        # Save ratings after each successful download
        with open(RATINGS_FILE, 'w') as f:
            json.dump(ratings, f, indent=2)
        
        return True
        
    except Exception as e:
        print(f"  ✗ Error: {e}")
        return False


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, executable_path='/usr/bin/chromium-browser')
        context = await browser.new_context(accept_downloads=True)
        page = await context.new_page()
        
        # Login
        print("Logging in to AnkiWeb...")
        await page.goto('https://ankiweb.net/account/login', wait_until='networkidle')
        await asyncio.sleep(2)
        
        await page.fill('input[type="text"]', 'evillanuevaf10@gmail.com')
        await page.fill('input[type="password"]', 'Evf123no')
        await page.click('button:has-text("Log In")')
        await asyncio.sleep(3)
        
        print("Logged in!\n")
        
        success = 0
        fail = 0
        total = len(to_download)
        
        for i, deck in enumerate(to_download):
            result = await download_deck(page, deck['id'], deck['title'], i + 1, total)
            if result:
                success += 1
            else:
                fail += 1
            
            # Small delay between downloads
            await asyncio.sleep(1)
        
        print(f"\n=== COMPLETE ===")
        print(f"Downloaded: {success}, Failed: {fail}")
        print(f"Total .apkg files: {len([f for f in os.listdir(DOWNLOAD_DIR) if f.endswith('.apkg')])}")
        
        await browser.close()


asyncio.run(main())
