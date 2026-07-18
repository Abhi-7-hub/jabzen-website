import urllib.request
import json
import os
import re
from datetime import datetime

# Configuration
PROJECT_ID = "jabzen-e13ff"
FIRESTORE_URL = f"https://firestore.googleapis.com/v1/projects/{PROJECT_ID}/databases/(default)/documents/blogs?pageSize=100"
FALLBACK_OG_IMAGE = "https://jabzen.com/assets/logo-monogram.png"

def get_field_value(fields, key, type_key='stringValue', default=''):
    if key in fields and type_key in fields[key]:
        return fields[key][type_key]
    return default

def generate_slug(title):
    slug = title.lower()
    slug = re.sub(r'[^\w\s-]', '', slug)
    slug = re.sub(r'[-\s]+', '-', slug)
    return slug.strip('-')

def clean_html_tags(raw_html):
    cleanr = re.compile('<.*?>')
    cleantext = re.sub(cleanr, '', raw_html)
    return cleantext.strip()

def format_content(content):
    trimmed = content.strip()
    if any(tag in trimmed for tag in ('<p', '<h', '<div', '<ul', '<ol', '<table')):
        return trimmed
    else:
        paragraphs = trimmed.split('\n\n')
        html_paras = []
        for p in paragraphs:
            if p.strip():
                escaped = p.strip().replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
                html_paras.append(f"<p>{escaped}</p>")
        return '\n'.join(html_paras)

def format_date(timestamp_str):
    try:
        # e.g., 2026-06-27T17:48:08.608Z
        dt = datetime.strptime(timestamp_str.split('.')[0], "%Y-%m-%dT%H:%M:%S")
        return dt.strftime("%B %d, %Y")
    except Exception:
        return "Recently"

def convert_paths_to_absolute(html_content):
    # Convert relative resource references to absolute root references
    html_content = re.sub(r'href=["\']assets/', 'href="/assets/', html_content)
    html_content = re.sub(r'src=["\']assets/', 'src="/assets/', html_content)
    html_content = re.sub(r'href=["\']styles\.min\.css', 'href="/styles.min.css', html_content)
    html_content = re.sub(r'src=["\']script\.min\.js', 'src="/script.min.js', html_content)
    
    # Convert standard nav and footer links to absolute
    html_content = re.sub(r'href=["\']\./["\']', 'href="/"', html_content)
    html_content = re.sub(r'href=["\']search-marketing["\']', 'href="/search-marketing"', html_content)
    html_content = re.sub(r'href=["\']performance-marketing["\']', 'href="/performance-marketing"', html_content)
    html_content = re.sub(r'href=["\']creative-services["\']', 'href="/creative-services"', html_content)
    html_content = re.sub(r'href=["\']ai-solutions["\']', 'href="/ai-solutions"', html_content)
    html_content = re.sub(r'href=["\']hire-marketing-freelancers["\']', 'href="/hire-marketing-freelancers"', html_content)
    html_content = re.sub(r'href=["\']about["\']', 'href="/about"', html_content)
    html_content = re.sub(r'href=["\']contact["\']', 'href="/contact"', html_content)
    html_content = re.sub(r'href=["\']blog(#[\w-]+)?["\']', r'href="/blog\1"', html_content)
    html_content = re.sub(r'href=["\']sitemap["\']', 'href="/sitemap"', html_content)
    return html_content

def generate():
    print("Starting Static Blog Page Generation...")
    
    # 1. Fetch Blogs
    blogs = []
    url = FIRESTORE_URL
    while url:
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req) as response:
                data = json.loads(response.read().decode('utf-8'))
                documents = data.get('documents', [])
                blogs.extend(documents)
                
                next_page_token = data.get('nextPageToken')
                if next_page_token:
                    url = f"{FIRESTORE_URL}&pageToken={next_page_token}"
                else:
                    url = None
        except Exception as e:
            print(f"Error querying Firestore REST API: {e}")
            break
            
    if not blogs:
        print("No blogs found or failed to fetch blogs.")
        return
        
    print(f"Successfully retrieved {len(blogs)} blog documents.")
    
    # 2. Read Template
    template_path = "read-blog.html"
    if not os.path.exists(template_path):
        print(f"Error: Template file {template_path} not found.")
        return
        
    with open(template_path, "r", encoding="utf-8") as f:
        template_html = f.read()
        
    # 3. Create blog output folder and clear old generated files
    output_dir = "blog"
    if os.path.exists(output_dir):
        for filename in os.listdir(output_dir):
            file_path = os.path.join(output_dir, filename)
            try:
                if os.path.isfile(file_path) or os.path.islink(file_path):
                    os.unlink(file_path)
            except Exception as e:
                print(f"Failed to delete {file_path}. Reason: {e}")
    else:
        os.makedirs(output_dir, exist_ok=True)
    
    # 4. Generate pages
    for doc in blogs:
        fields = doc.get("fields", {})
        
        # Extract fields
        doc_name = doc.get("name", "")
        blog_id = doc_name.split("/")[-1] if doc_name else ""
        
        title = get_field_value(fields, "title")
        content = get_field_value(fields, "content")
        category = get_field_value(fields, "category", default="General")
        company = get_field_value(fields, "company", default="Independent")
        image = get_field_value(fields, "image")
        author_name = get_field_value(fields, "authorName", default="Author")
        author_photo = get_field_value(fields, "authorPhoto", default="https://www.gravatar.com/avatar/?d=mp")
        slug = get_field_value(fields, "slug")
        
        # Visibility and date
        visibility = get_field_value(fields, "visibility", default="Public")
        created_at_raw = get_field_value(fields, "createdAt", type_key="timestampValue")
        date_str = format_date(created_at_raw)
        
        # Skip private blogs if they are not meant to be public
        if visibility == "Private":
            print(f"Skipping private blog post: {title}")
            continue
            
        if not slug:
            slug = generate_slug(title)
            
        print(f"Generating: blog/{slug}.html (ID: {blog_id})")
        
        # Create an excerpt
        plain_text = clean_html_tags(content)
        excerpt = plain_text[:160].strip() + "..." if len(plain_text) > 160 else plain_text
        
        # Format HTML content
        formatted_body_html = format_content(content)
        
        # Set OG Image
        og_image = image if image else FALLBACK_OG_IMAGE
        
        # Copy template
        html = template_html
        
        # Inject metadata
        html = html.replace(
            '<title>Read Blog | JABZEN | Premium Growth Partner</title>',
            f'<title>{title} | JABZEN Blog</title>'
        )
        html = html.replace(
            '<meta name="description" content="Read full strategic insights and frameworks on SEO, AI, Meta Ads, and Branding by JABZEN.">',
            f'<meta name="description" content="{excerpt}">'
        )
        
        # Inject canonical and Open Graph metadata
        canonical_and_og = f"""<link rel="canonical" href="https://jabzen.com/blog/{slug}">
  <meta property="og:title" content="{title} | JABZEN Blog">
  <meta property="og:description" content="{excerpt}">
  <meta property="og:url" content="https://jabzen.com/blog/{slug}">
  <meta property="og:type" content="article">
  <meta property="og:image" content="{og_image}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{title} | JABZEN Blog">
  <meta name="twitter:description" content="{excerpt}">
  <meta name="twitter:image" content="{og_image}">"""
        
        html = html.replace('<link rel="canonical" href="https://jabzen.com/read-blog.html">', canonical_and_og)
        
        # Modify loading state and inject static content
        html = html.replace(
            '<div class="loading-state" id="loading-state">',
            '<div class="loading-state" id="loading-state" style="display: none;">'
        )
        html = html.replace(
            '<article id="blog-article" style="display: none;">',
            '<article id="blog-article" style="display: block;">'
        )
        
        # Inject fields
        html = html.replace('<span class="eyebrow" id="blog-cat" style="margin: 0;">SEO</span>', f'<span class="eyebrow" id="blog-cat" style="margin: 0;">{category}</span>')
        html = html.replace('<span style="color: var(--text-secondary); font-size: 0.85rem; font-family: var(--font-body);" id="blog-date">Date</span>', f'<span style="color: var(--text-secondary); font-size: 0.85rem; font-family: var(--font-body);" id="blog-date">{date_str}</span>')
        html = html.replace('<h1 class="blog-detail-title" id="blog-title">Title of the Blog Post</h1>', f'<h1 class="blog-detail-title" id="blog-title">{title}</h1>')
        html = html.replace('<img id="author-img" src="https://www.gravatar.com/avatar/?d=mp" alt="Author avatar">', f'<img id="author-img" src="{author_photo}" alt="Author avatar">')
        html = html.replace('<h4 id="author-name">Author Name</h4>', f'<h4 id="author-name">{author_name}</h4>')
        html = html.replace('<p id="author-company">Company / Role</p>', f'<p id="author-company">{company}</p>')
        
        # Inject cover image
        if image:
            html = html.replace(
                '<div class="blog-detail-cover" id="cover-wrap">',
                '<div class="blog-detail-cover" id="cover-wrap" style="display: block;">'
            )
            html = html.replace('<img id="blog-cover" src="" alt="Blog Cover">', f'<img id="blog-cover" src="{image}" alt="{title}">')
        else:
            html = html.replace(
                '<div class="blog-detail-cover" id="cover-wrap">',
                '<div class="blog-detail-cover" id="cover-wrap" style="display: none;">'
            )
            
        # Inject body content
        html = html.replace('<!-- Content will be injected here -->', formatted_body_html)
        
        # Hardcode Firestore blog ID inside script for dynamic comment fetching
        html = html.replace("const currentBlogId = urlParams.get('id');", f"const currentBlogId = '{blog_id}';")
        
        # Convert relative paths to absolute root-relative paths
        html = convert_paths_to_absolute(html)
        
        # Write file
        output_file_path = os.path.join(output_dir, f"{slug}.html")
        with open(output_file_path, "w", encoding="utf-8") as out_f:
            out_f.write(html)
            
    print("Static blog generation complete!")

if __name__ == "__main__":
    generate()
