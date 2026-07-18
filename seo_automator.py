import os
import re
import json
import urllib.request
import urllib.parse
import subprocess

# Configuration & Defaults
PROJECT_ID = "jabzen-e13ff"
FIRESTORE_URL = f"https://firestore.googleapis.com/v1/projects/{PROJECT_ID}/databases/(default)/documents/blogs?pageSize=100"
SYNDICATED_FILE = "syndicated_posts.json"
ENV_FILE = ".env"

def load_env():
    env = {}
    if os.path.exists(ENV_FILE):
        with open(ENV_FILE, "r") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    key, val = line.split("=", 1)
                    env[key.strip()] = val.strip()
    return env

def save_syndicated(posts):
    with open(SYNDICATED_FILE, "w") as f:
        json.dump(posts, f, indent=2)

def load_syndicated():
    if os.path.exists(SYNDICATED_FILE):
        try:
            with open(SYNDICATED_FILE, "r") as f:
                return json.load(f)
        except Exception:
            return []
    return []

def html_to_markdown(html):
    md = html
    # Replace headers
    md = re.sub(r'<h1>(.*?)</h1>', r'# \1\n', md)
    md = re.sub(r'<h2>(.*?)</h2>', r'## \1\n', md)
    md = re.sub(r'<h3>(.*?)</h3>', r'### \1\n', md)
    md = re.sub(r'<h4>(.*?)</h4>', r'#### \1\n', md)
    # Replace bold / strong
    md = re.sub(r'<strong>(.*?)</strong>', r'**\1**', md)
    md = re.sub(r'<b>(.*?)</b>', r'**\1**', md)
    # Replace italics / em
    md = re.sub(r'<em>(.*?)</em>', r'*\1*', md)
    md = re.sub(r'<i>(.*?)</i>', r'*\1*', md)
    # Replace links
    md = re.sub(r'<a\s+[^>]*href=["\'](.*?)["\'][^>]*>(.*?)</a>', r'[\2](\1)', md)
    # Replace images
    md = re.sub(r'<img\s+[^>]*src=["\'](.*?)["\'][^>]*alt=["\'](.*?)["\'][^>]*>', r'![\2](\1)', md)
    # Replace line breaks and paragraphs
    md = re.sub(r'<br\s*/?>', r'\n', md)
    md = re.sub(r'</p>', r'\n\n', md)
    md = re.sub(r'<p[^>]*>', r'', md)
    # Strip lists
    md = re.sub(r'<li>(.*?)</li>', r'* \1\n', md)
    md = re.sub(r'</?ul[^>]*>', r'', md)
    md = re.sub(r'</?ol[^>]*>', r'', md)
    # Strip remaining HTML tags
    md = re.sub(r'<.*?>', r'', md)
    # Decode common HTML entities
    md = md.replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&#39;', "'")
    return md.strip()

def get_field_value(fields, key, type_key='stringValue', default=''):
    if key in fields and type_key in fields[key]:
        return fields[key][type_key]
    return default

def publish_to_medium(token, title, content_html, canonical_url):
    print(f" -> Publishing to Medium: '{title}'")
    try:
        # Step 1: Get User ID
        req = urllib.request.Request(
            "https://api.medium.com/v1/me",
            headers={"Authorization": f"Bearer {token}", "User-Agent": "Mozilla/5.0"}
        )
        with urllib.request.urlopen(req) as res:
            user_data = json.loads(res.read().decode('utf-8'))
            author_id = user_data["data"]["id"]
            
        # Step 2: Post Article
        post_url = f"https://api.medium.com/v1/users/{author_id}/posts"
        body = json.dumps({
            "title": title,
            "contentFormat": "html",
            "content": f"<h1>{title}</h1>\n{content_html}",
            "canonicalUrl": canonical_url,
            "publishStatus": "public"
        }).encode('utf-8')
        
        post_req = urllib.request.Request(
            post_url,
            data=body,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
                "User-Agent": "Mozilla/5.0"
            }
        )
        with urllib.request.urlopen(post_req) as post_res:
            result = json.loads(post_res.read().decode('utf-8'))
            print(f"    [Medium Success] Published post! URL: {result['data']['url']}")
            return True
    except Exception as e:
        print(f"    [Medium Error] Failed to publish: {e}")
        return False

def publish_to_devto(api_key, title, content_html, canonical_url):
    print(f" -> Publishing to Dev.to: '{title}'")
    try:
        markdown_body = html_to_markdown(content_html)
        
        post_url = "https://dev.to/api/articles"
        body = json.dumps({
            "article": {
                "title": title,
                "published": True,
                "body_markdown": markdown_body,
                "canonical_url": canonical_url
            }
        }).encode('utf-8')
        
        req = urllib.request.Request(
            post_url,
            data=body,
            headers={
                "api-key": api_key,
                "Content-Type": "application/json",
                "User-Agent": "Mozilla/5.0"
            }
        )
        with urllib.request.urlopen(req) as res:
            result = json.loads(res.read().decode('utf-8'))
            print(f"    [Dev.to Success] Published article! URL: {result['url']}")
            return True
    except Exception as e:
        print(f"    [Dev.to Error] Failed to publish: {e}")
        return False

def print_pdf_via_chrome(slug):
    print(f" -> Compiling PDF for post: '{slug}'")
    try:
        os.makedirs("pdfs", exist_ok=True)
        pdf_path = f"pdfs/{slug}.pdf"
        local_url = f"http://localhost:5502/blog/{slug}"
        
        chrome_cmd = [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "--headless",
            "--disable-gpu",
            f"--print-to-pdf={pdf_path}",
            local_url
        ]
        
        result = subprocess.run(chrome_cmd, capture_output=True, text=True)
        if result.returncode == 0:
            print(f"    [PDF Success] PDF generated at {pdf_path}")
            return True
        else:
            print(f"    [PDF Error] Headless Chrome printed with code {result.returncode}: {result.stderr}")
            return False
    except Exception as e:
        print(f"    [PDF Error] Headless Chrome print exception: {e}")
        return False

def ping_indexnow(site_url, key, slug):
    print(f" -> Pinging IndexNow for slug: '{slug}'")
    try:
        # Write validation key file to root if not already present
        validation_file = f"{key}.txt"
        if not os.path.exists(validation_file):
            with open(validation_file, "w") as f:
                f.write(key)
            print(f"    [IndexNow] Created validation file: {validation_file}")
            
        post_url = "https://www.bing.com/indexnow"
        target_url = f"{site_url}/blog/{slug}"
        
        body = json.dumps({
            "host": site_url.replace("https://", "").replace("http://", ""),
            "key": key,
            "keyLocation": f"{site_url}/{validation_file}",
            "urlList": [target_url]
        }).encode('utf-8')
        
        req = urllib.request.Request(
            post_url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "User-Agent": "Mozilla/5.0"
            }
        )
        with urllib.request.urlopen(req) as res:
            if res.status == 200:
                print(f"    [IndexNow Success] Successfully pinged IndexNow for {target_url}!")
                return True
            else:
                print(f"    [IndexNow Warning] Received response code: {res.status}")
                return False
    except Exception as e:
        print(f"    [IndexNow Error] Failed to ping IndexNow: {e}")
        return False

def main():
    print("==============================================")
    print("Starting Automated Off-Page SEO & Link Building")
    print("==============================================")
    
    env = load_env()
    medium_token = env.get("MEDIUM_TOKEN")
    devto_key = env.get("DEVTO_API_KEY")
    indexnow_key = env.get("INDEXNOW_KEY", "c8e9b04f7a213e8d901b7aefd8328c61")
    site_url = env.get("SITE_URL", "https://jabzen.com")
    
    if not medium_token and not devto_key:
        print("WARNING: No tokens found in .env. Only local PDF generation will be processed.")
        print("To enable social syndication, add MEDIUM_TOKEN and DEVTO_API_KEY to your .env file.")
        
    syndicated = load_syndicated()
    
    # 1. Query Firestore for blogs
    print("Fetching posts from Firestore API...")
    blogs = []
    url = FIRESTORE_URL
    while url:
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req) as response:
                data = json.loads(response.read().decode('utf-8'))
                documents = data.get('documents', [])
                blogs.extend(documents)
                url = data.get('nextPageToken')
                if url:
                    url = f"{FIRESTORE_URL}&pageToken={url}"
        except Exception as e:
            print(f"Error reading Firestore documents: {e}")
            break
            
    print(f"Total posts retrieved from database: {len(blogs)}")
    
    # 2. Process each post
    updated_syndicated = list(syndicated)
    new_syndications = 0
    
    for blog in blogs:
        fields = blog.get("fields", {})
        title = get_field_value(fields, "title")
        content = get_field_value(fields, "content")
        raw_slug = get_field_value(fields, "slug")
        
        if not title or not raw_slug:
            continue
            
        slug = raw_slug.strip()
        canonical_url = f"{site_url}/blog/{slug}"
        
        # Check if already syndicated
        if slug in syndicated:
            continue
            
        print(f"\nProcessing new blog post: '{title}' ({slug})")
        
        # A. Syndicate to Medium
        medium_success = True
        if medium_token:
            medium_success = publish_to_medium(medium_token, title, content, canonical_url)
            
        # B. Syndicate to Dev.to
        devto_success = True
        if devto_key:
            devto_success = publish_to_devto(devto_key, title, content, canonical_url)
            
        # C. Generate PDF of the post
        pdf_success = print_pdf_via_chrome(slug)
        
        # D. Ping IndexNow
        indexnow_success = ping_indexnow(site_url, indexnow_key, slug)
        
        # Add to syndicated file if successfully processed
        if medium_success and devto_success:
            updated_syndicated.append(slug)
            new_syndications += 1
            
    if new_syndications > 0:
        save_syndicated(updated_syndicated)
        print(f"\nSyndication completed. Registered {new_syndications} new posts in {SYNDICATED_FILE}.")
    else:
        print("\nNo new posts to syndicate. All database posts are up to date.")
    print("==============================================")

if __name__ == "__main__":
    main()
