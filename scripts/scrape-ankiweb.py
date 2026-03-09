"""
Scrape AnkiWeb shared decks search results for medical deck metadata.
Collects: deck ID, title, card count, rating info, description.
"""
import requests
import json
import time
import re
from bs4 import BeautifulSoup

SEARCH_TERMS = [
    "medical", "MCAT", "USMLE", "Step 1", "Step 2", "anatomy",
    "pathology", "pharmacology", "physiology", "biochemistry",
    "microbiology", "immunology", "histology", "embryology",
    "neurology", "cardiology", "surgery", "pediatrics",
    "psychiatry", "dermatology", "radiology", "Zanki",
    "AnKing", "Pathoma", "Sketchy", "First Aid",
    "internal medicine", "obstetrics gynecology", "family medicine",
    "emergency medicine", "NCLEX nursing", "COMLEX osteopathic",
    "Boards and Beyond", "Pixorize", "MileDown", "Ortho528",
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}

all_decks = {}

for term in SEARCH_TERMS:
    print(f"Searching: {term}")
    try:
        url = f"https://ankiweb.net/shared/decks?search={requests.utils.quote(term)}"
        resp = requests.get(url, headers=HEADERS, timeout=15)
        if resp.status_code != 200:
            print(f"  HTTP {resp.status_code}")
            continue
        
        soup = BeautifulSoup(resp.text, "html.parser")
        
        # AnkiWeb uses a table or list format for shared decks
        # Try to find deck links
        links = soup.find_all("a", href=re.compile(r"/shared/info/\d+"))
        for link in links:
            href = link.get("href", "")
            match = re.search(r"/shared/info/(\d+)", href)
            if match:
                deck_id = match.group(1)
                title = link.get_text(strip=True)
                if deck_id not in all_decks and title:
                    all_decks[deck_id] = {"id": deck_id, "title": title, "search_term": term}
                    print(f"  Found: {title} (ID: {deck_id})")
        
        time.sleep(0.5)
    except Exception as e:
        print(f"  Error: {e}")

print(f"\nTotal unique decks found: {len(all_decks)}")

# Now fetch details for each deck
detailed_decks = []
for i, (deck_id, info) in enumerate(all_decks.items()):
    print(f"[{i+1}/{len(all_decks)}] Fetching details: {info['title']}")
    try:
        url = f"https://ankiweb.net/shared/info/{deck_id}"
        resp = requests.get(url, headers=HEADERS, timeout=15)
        if resp.status_code != 200:
            continue
        
        soup = BeautifulSoup(resp.text, "html.parser")
        text = soup.get_text()
        
        # Extract card count from "Sample (from XXXX notes)"
        card_match = re.search(r"from (\d[\d,]*) notes?\)", text)
        card_count = int(card_match.group(1).replace(",", "")) if card_match else 0
        
        # Extract size info
        size_match = re.search(r"([\d.]+)(KB|MB|GB)", text)
        size_str = f"{size_match.group(1)}{size_match.group(2)}" if size_match else ""
        
        # Extract image/audio count
        img_match = re.search(r"(\d+) images?", text)
        audio_match = re.search(r"(\d+) audio", text)
        image_count = int(img_match.group(1)) if img_match else 0
        audio_count = int(audio_match.group(1)) if audio_match else 0
        
        # Extract thumbs up/down
        thumbs_up = 0
        thumbs_down = 0
        # Look for rating numbers near thumbs icons
        rating_match = re.search(r'(\d+)\s*(\d+)', text[:500])
        
        # Extract description
        desc_elem = soup.find("h2", string=re.compile("Description", re.I))
        description = ""
        if desc_elem:
            next_elem = desc_elem.find_next_sibling()
            if next_elem:
                description = next_elem.get_text(strip=True)[:500]
        
        # Extract update date
        date_match = re.search(r"Updated (\d{4}-\d{2}-\d{2})", text)
        updated = date_match.group(1) if date_match else ""
        
        deck_data = {
            "id": deck_id,
            "title": info["title"],
            "description": description,
            "cardCount": card_count,
            "size": size_str,
            "imageCount": image_count,
            "audioCount": audio_count,
            "updated": updated,
            "searchTerm": info["search_term"],
        }
        detailed_decks.append(deck_data)
        print(f"  Cards: {card_count}, Size: {size_str}, Updated: {updated}")
        
        time.sleep(0.3)
    except Exception as e:
        print(f"  Error: {e}")

# Save results
output_path = "/home/ubuntu/medola/scripts/ankiweb-decks.json"
with open(output_path, "w") as f:
    json.dump(detailed_decks, f, indent=2)

print(f"\nSaved {len(detailed_decks)} decks to {output_path}")
