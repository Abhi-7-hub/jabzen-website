import os
import re
from datetime import datetime

BUILD_VERSION = datetime.now().strftime("%Y%m%d%H%M")

def apply_cache_busting(content):
    pattern = r'((?:[a-zA-Z0-9_-]+\.)+(?:css|js|png|jpg|webp))\?v=[^\s"\'`>]+'
    return re.sub(pattern, rf'\1?v={BUILD_VERSION}', content)

# Define revised consolidated pages to generate
pages_data = {
    "search-marketing": {
        "title": "SEO & Blog Content Writing Services | JABZEN | Freelance Growth Partner",
        "breadcrumb": "SEO & Content",
        "heading": "SEO Content Writing & Blog Management",
        "description": "Google doesn't read minds—it reads SEO. Stop writing articles that only your mom reads. I write search-optimized, engaging articles that rank on Google, Bing, and AI search engines.",
        "cards": [
            ("SEO Content Writing", "High-quality, research-backed articles and AI-optimized blog posts designed to capture target keywords and organic traffic."),
            ("AI Search Optimization (AEO & GEO)", "Structuring content with semantic schemas to rank inside AI answer engines like ChatGPT Search, Perplexity, and Gemini."),
            ("Keyword & Topic Research", "Mapping out high-intent search terms and low-competition topics to dominate your niche search results.")
        ]
    },
    "performance-marketing": {
        "title": "Digital Marketing & Social Media Management | JABZEN | Freelance Growth Partner",
        "breadcrumb": "Social Media",
        "heading": "Social Media Management & Marketing Support",
        "description": "Boring social feeds are a fast track to being forgotten. I manage your Instagram, Facebook, and LinkedIn pages, creating content that stops the scroll.",
        "cards": [
            ("Social Media Management", "Complete channel management—designing posts, writing engaging captions, and keeping your feed consistently active."),
            ("Personal Brand Building", "Helping founders, creators, and professionals stand out with premium LinkedIn posts, X threads, and brand strategy."),
            ("Lead Funnels & Paid Ads", "Simple, direct-response ad structures and pixel-tracked campaigns on Google and Meta Ads to capture high-intent leads.")
        ]
    },
    "creative-services": {
        "title": "Video Editing & Graphic Design Services | JABZEN | Freelance Growth Partner",
        "breadcrumb": "Video & Design",
        "heading": "Video Editing, Thumbnails & Graphic Design",
        "description": "If your video hooks don't grab attention in the first 2 seconds, you're invisible. I edit high-retention Reels, Shorts, and YouTube videos that keep people watching.",
        "cards": [
            ("Premium Video Editing", "Dynamic subtitle additions, fast-paced transitions, sound effects overlays, and color grading for YouTube and Shorts/Reels."),
            ("High-CTR Thumbnails", "Eye-catching YouTube thumbnails designed to boost click-through rates and get your videos more clicks."),
            ("Custom Graphic Design", "Brand guidelines, logos, Instagram carousel designs, and aesthetic promotional templates built to convert.")
        ]
    },
    "ai-solutions": {
        "title": "WordPress Web Development & Landing Pages | JABZEN | Freelance Growth Partner",
        "breadcrumb": "Web & Automation",
        "heading": "WordPress Development, Landing Pages & AI Workflows",
        "description": "An ugly, slow website is a 'keep out' sign for your visitors. I build fast WordPress sites, clean landing pages, and custom AI automations so you don't do busywork.",
        "cards": [
            ("WordPress Web Development", "Creating professional, clean, and responsive WordPress sites that display beautifully on mobile and desktop."),
            ("Landing Page Design", "Ultra-fast, distraction-free landing pages optimized for maximum lead captures and consultation bookings."),
            ("AI Workflow Automation", "Setting up custom database scripts, automated lead notifications, and repurposing pipelines to save hours of manual work.")
        ]
    },
    "hire-marketing-freelancers": {
        "title": "Freelance Digital Services under One Roof | JABZEN",
        "breadcrumb": "Why Jabzen",
        "heading": "The Direct, One-to-One Freelance Digital Alternative",
        "description": "Skip the agency markups and communication gaps. Work directly with me to manage your content writing, video editing, social channels, and web development.",
        "cards": [
            ("No Agency Overhead", "You work directly with the founder—meaning faster edits, direct WhatsApp/Slack communication, and lower pricing."),
            ("Complete Digital Coverage", "From graphic design and WordPress coding to SEO articles and Reels video editing under one single trusted roof."),
            ("Transparent Deliverables", "Clear monthly retainers with detailed campaign goals. No hidden retainers, no boring agency templates."),
            ("Results-Oriented Approach", "We focus on key outcomes—building your organic audience, getting real leads, and saving your valuable hours.")
        ]
    }
}

HTML_HEADER = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{description}">
  <link rel="canonical" href="https://jabzen.com/{canonical_slug}">
  <link rel="icon" href="assets/favicon.png">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <link rel="stylesheet" href="styles.min.css?v=18">
</head>
<body class="page-{canonical_slug}">
  <div class="scroll-progress-container"><div class="scroll-progress-bar" id="scrollBar"></div></div>
  <a class="skip-link" href="#main">Skip to content</a>
  <!-- Header -->
  <header class="site-header" id="site-header">
    <nav class="nav" aria-label="Main navigation">
      <a class="brand" href="./" aria-label="JABZEN home">
        <img src="assets/logo-monogram.png?v=3" alt="JABZEN Logo" class="brand-logo-img" style="width: 52px; height: 52px; object-fit: contain;">
        <span class="brand-text">JABZEN<small>Creative Marketing</small></span>
      </a>
      <div class="header-search-bar">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" id="global-search-input" placeholder="Search JABZEN...">
      </div>
      <div class="nav-links" data-nav-links>
        <a href="./" class="nav-marketing-link">Marketing</a>
        <a href="./" class="nav-normal-link">Marketing</a>
        <div class="nav-dropdown nav-normal-link">
          <a href="#" class="dropdown-trigger" aria-haspopup="true" aria-expanded="false">Services <span class="arrow">&darr;</span></a>
          <ul class="dropdown-menu">
            <li><a href="search-marketing">SEO &amp; Blog Writing</a></li>
            <li><a href="performance-marketing">Social Media &amp; Ads</a></li>
            <li><a href="creative-services">Video Editing &amp; Design</a></li>
            <li><a href="ai-solutions">Web Dev &amp; Automation</a></li>
            <li><a href="hire-marketing-freelancers">Why Choose JABZEN</a></li>
          </ul>
        </div>
        <a href="about" class="nav-normal-link">About</a>
        <a href="contact" class="nav-normal-link">Contact</a>
        
        <!-- Mobile Drawer Action Buttons -->
        <a href="blog#write" class="nav-write-link mobile-only">
          <i class="fa-solid fa-pen-to-square"></i> Write
        </a>
        
        <div id="mobile-user-profile" class="mobile-only mobile-profile-container" style="display: none; border-top: 1px solid var(--border-color); padding-top: 1.5rem; margin-top: 0.5rem; width: 100%;">
          <div class="mobile-profile-header" style="display: flex; align-items: center; gap: 12px; margin-bottom: 1rem;">
            <img id="mobile-profile-avatar" src="https://www.gravatar.com/avatar/?d=mp" alt="Profile" style="width: 40px; height: 40px; border-radius: 50%; border: 2px solid var(--brand-primary); object-fit: cover;">
            <div>
              <div id="mobile-profile-name" style="font-weight: 700; font-size: 0.95rem; color: var(--text-primary);">User Name</div>
              <div id="mobile-profile-email" style="font-size: 0.75rem; color: var(--text-secondary); word-break: break-all;">email@example.com</div>
            </div>
          </div>
          <div class="mobile-profile-menu" style="display: flex; flex-direction: column; gap: 0.75rem; padding-left: 0.25rem;">
            <a href="blog#blog-auth-section" style="font-size: 0.9rem; color: var(--text-secondary); display: flex; align-items: center; gap: 8px;"><i class="fa-solid fa-gauge" style="width: 16px;"></i> Dashboard</a>
            <a href="blog#settings" style="font-size: 0.9rem; color: var(--text-secondary); display: flex; align-items: center; gap: 8px;"><i class="fa-solid fa-gear" style="width: 16px;"></i> Settings</a>
            <a href="blog#privacy" style="font-size: 0.9rem; color: var(--text-secondary); display: flex; align-items: center; gap: 8px;"><i class="fa-solid fa-shield-halved" style="width: 16px;"></i> Privacy &amp; Security</a>
            <button id="mobile-logout-btn" type="button" class="btn btn-outline" style="padding: 0.45rem 1rem; font-size: 0.85rem; border-radius: 8px; font-weight: 600; width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; color: #ff4d4d; border-color: rgba(255, 77, 77, 0.2); margin-top: 0.5rem;"><i class="fa-solid fa-right-from-bracket"></i> Sign Out</button>
          </div>
        </div>
        
        <a href="blog#blog-auth-section" id="mobile-login-btn" class="mobile-only btn btn-outline" style="width: 100%; margin-top: 0.5rem; justify-content: center; display: none;">Sign In / Join Blog</a>
        <a class="btn btn-primary header-cta-btn mobile-only" href="blog" style="width: 100%; margin-top: 0.5rem; justify-content: center; display: none;">Blog</a>
      </div>
      <div class="blog-nav-icons">
        <a href="#" onclick="window.selectMenuTab('home'); window.toggleDrawer(false); window.toggleChatDrawer(false); return false;" class="blog-nav-icon-link" title="Home Feed">
          <i class="fa-solid fa-house"></i> <span class="nav-icon-text">Home</span>
        </a>
        <a href="#" onclick="window.toggleChatDrawer(true); window.toggleDrawer(false); return false;" class="blog-nav-icon-link" title="Messages">
          <i class="fa-solid fa-comments"></i> <span class="nav-icon-text">Messages</span>
        </a>
        <a href="#" onclick="window.toggleDrawer(true, 'manage'); window.toggleChatDrawer(false); return false;" class="blog-nav-icon-link" title="Profile Dashboard">
          <i class="fa-solid fa-user"></i> <span class="nav-icon-text">Profile Dashboard</span>
        </a>
      </div>
      <div class="nav-actions">
        <a href="blog#write" id="nav-write-btn" class="nav-write-link">
          <i class="fa-solid fa-pen-to-square"></i> Write
        </a>
        <div id="header-user-profile" class="header-profile-container" style="display: none;">
          <button id="header-profile-btn" class="header-profile-btn" aria-label="User profile" type="button">
            <img id="header-profile-avatar" src="https://www.gravatar.com/avatar/?d=mp" alt="Profile">
            <span id="header-profile-display-name" class="header-profile-display-name">Author</span>
            <i class="fa-solid fa-chevron-down" style="font-size: 0.7rem; color: var(--text-secondary);"></i>
          </button>
          <div id="header-profile-dropdown" class="header-profile-dropdown">
            <div class="dropdown-user-info">
              <div id="header-profile-name" class="dropdown-user-name">User Name</div>
              <div id="header-profile-email" class="dropdown-user-email">email@example.com</div>
            </div>
            <a href="blog#blog-auth-section" class="dropdown-link"><i class="fa-solid fa-gauge"></i> Dashboard</a>
            <a href="blog#settings" class="dropdown-link"><i class="fa-solid fa-gear"></i> Settings</a>
            <a href="blog#privacy" class="dropdown-link"><i class="fa-solid fa-shield-halved"></i> Privacy &amp; Security</a>
            <button id="header-logout-btn" type="button" class="btn btn-outline" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; min-height: unset; border-radius: 8px; font-weight: 500; width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; color: #ff4d4d; border-color: rgba(255, 77, 77, 0.2);"><i class="fa-solid fa-right-from-bracket"></i> Sign Out</button>
          </div>
        </div>
        <a href="blog#blog-auth-section" id="header-login-btn" class="btn btn-outline header-login-btn" style="margin-right: 0.5rem; display: none;">Sign In</a>
        <a class="btn btn-primary header-cta-btn" href="blog">Blog</a>
        <button class="menu-toggle" type="button" data-menu-toggle aria-label="Open menu" aria-expanded="false">&equiv;</button>
      </div>
    </nav>
  </header>
"""

HTML_FOOTER = """
  <!-- Funky Floating Badge -->
  <div class="funky-floating-badge" aria-hidden="true"><span>100% Agency-Free ⚡</span></div>

  <!-- Floating social FAB menu bottom right -->
  <div class="social-fab-container" data-social-fab>
    <div class="social-links-expand">
      <a href="https://www.linkedin.com/company/110264236/" target="_blank" rel="noopener" class="fab-btn linkedin" aria-label="LinkedIn">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.779-1.75-1.75s.784-1.75 1.75-1.75 1.75.779 1.75 1.75-.784 1.75-1.75 1.75zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
      </a>
      <a href="https://www.instagram.com/jabzen.digital/" target="_blank" rel="noopener" class="fab-btn instagram" aria-label="Instagram">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
      </a>
      <a href="https://www.facebook.com/share/18nExq4nbi/" target="_blank" rel="noopener" class="fab-btn facebook" aria-label="Facebook">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z"/></svg>
      </a>
      <a href="https://x.com/abhishek4srmu" target="_blank" rel="noopener" class="fab-btn twitter" aria-label="Twitter/X">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
      </a>
      <a href="https://youtube.com/@jabzen_digitalgrowth?si=WuvoRP5fkmYw152f" target="_blank" rel="noopener" class="fab-btn youtube" aria-label="YouTube">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.517 3.545 12 3.545 12 3.545s-7.517 0-9.388.507a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.871.507 9.388.507 9.388.507s7.517 0 9.388-.507a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
      </a>
    </div>
    <a href="https://wa.me/918840863659" target="_blank" rel="noopener" class="fab-main-trigger whatsapp" aria-label="WhatsApp chat">
      <svg class="icon-svg" viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.003 5.324 5.328 0 11.859 0c3.166.001 6.141 1.233 8.378 3.469 2.237 2.235 3.469 5.21 3.468 8.379-.003 6.534-5.329 11.858-11.86 11.858-2.001-.001-3.97-.508-5.717-1.474L0 24zm6.549-3.238c1.658.983 3.284 1.503 4.909 1.504 5.405 0 9.805-4.394 9.807-9.8.002-2.617-1.013-5.078-2.86-6.928C16.607 3.687 14.15 2.673 11.53 2.673c-5.405 0-9.807 4.394-9.809 9.8-.001 1.83.499 3.613 1.447 5.174l-.953 3.478 3.567-.936c1.554.848 3.023 1.157 4.372 1.157zm12.355-6.702c-.3-.15-1.771-.875-2.046-.975-.275-.1-.475-.15-.675.15-.2.3-.775.975-.95 1.175-.175.2-.35.225-.65.075-3.519-1.758-5.314-3.717-6.525-5.8-.3-.513.233-.474.723-.974.137-.14.225-.263.292-.375.068-.112.034-.213-.017-.313-.05-.1-.475-1.143-.65-1.562-.171-.41-.363-.356-.5-.356-.1-.004-.217-.004-.334-.004-.117 0-.308.043-.469.22C7.307 4.7 6.8 5.176 6.8 6.161s.717 1.932.817 2.067c.1.135 1.414 2.158 3.424 3.028 1.636.709 2.27.765 3.09.684.514-.05 1.54-.63 1.754-1.24.214-.61.214-1.133.15-1.24-.064-.108-.244-.16-.544-.31z"/>
      </svg>
    </a>
  </div>

  <!-- Footer -->
  <footer class="footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand">
          <a class="brand" href="./" aria-label="JABZEN home">
            <img src="assets/logo-monogram.png?v=3" alt="JABZEN Logo" class="brand-logo-img" style="width: 52px; height: 52px; object-fit: contain;">
            <span class="brand-text">JABZEN<small>Creative Marketing</small></span>
          </a>
          <p>Bespoke acquisition pipelines designed for long-term scalability and authority.</p>
        </div>
        <div class="footer-col">
          <h3>Services</h3>
          <ul>
            <li><a href="search-marketing">SEO &amp; Blog Writing</a></li>
            <li><a href="creative-services">Video &amp; Design</a></li>
            <li><a href="performance-marketing">Social Media &amp; Ads</a></li>
            <li><a href="ai-solutions">Web Dev &amp; Automation</a></li>
            <li><a href="hire-marketing-freelancers">Why Choose JABZEN</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Methodology</h3>
          <ul>
            <li><a href="./#process">Discover</a></li>
            <li><a href="./#process">Strategize</a></li>
            <li><a href="./#process">Execute</a></li>
            <li><a href="./#process">Scale</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Contact</h3>
          <ul>
            <li><a href="mailto:info@jabzen.com">info@jabzen.com</a></li>
            <li><a href="https://wa.me/918840863659" target="_blank" rel="noopener">WhatsApp Live</a></li>
            <li><span>India &bull; Serving Globally</span></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; 2026 JABZEN. Proprietary brand of Abhishek Pratap Singh, Independent Consultant &bull; <a href="sitemap" style="color: var(--text-secondary); text-decoration: none; font-weight: 600;">Sitemap</a></span>
        <span>Lucknow, India &bull; Serving Clients Globally</span>
      </div>
    </div>
  </footer>
  <script src="main.min.js?v=18" defer></script>
</body>
</html>
"""

BLOG_HTML_FOOTER = """  <!-- Firebase Compatibility SDK for App, Auth, Firestore and Storage -->
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js" defer></script>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-storage-compat.js" defer></script>
  <script src="script.min.js?v=18" defer></script>
</body>
</html>
"""

def generate_service_pages():
    for slug, info in pages_data.items():
        filename = f"{slug}.html"
        title = info["title"]
        heading = info["heading"]
        desc = info["description"]
        
        # Override titles & descriptions specifically for landing page conversion
        if slug == "search-marketing":
            title = "SEO Services: Drive Organic Traffic & AI Search Answers | JABZEN"
            heading = "SEO & Search Engine Optimization: Get Found by High-Intent Buyers Today"
            desc = "Improve search engine rankings, optimize for voice search AEO, and index in generative AI models to scale organic lead generation without monthly ad spend."
        elif slug == "performance-marketing":
            title = "Performance Marketing Funnels & Ad Campaigns | JABZEN"
            heading = "Performance Ads & Funnel Optimization: Turn Paid Traffic into Profitable Conversions"
            desc = "Deploy direct-response ads on Meta and Google, fast glassmorphic landing pages, and lead tracking pipelines to stop wasting ad spend and capture ready-to-buy customers."
        elif slug == "creative-services":
            title = "Creative Production, Video Editing & Visual Branding | JABZEN"
            heading = "Creative Production & Visual Branding: Storytelling That Converts"
            desc = "Direct response creative assets, viral Reel/Short-form video production, minimal custom monograms, and luxury branding guidelines designed to capture attention and build authority."
        elif slug == "ai-solutions":
            title = "AI Marketing Solutions & Custom Workflow Automation | JABZEN"
            heading = "AI Marketing Solutions & Automation: Scale Your Execution 24/7"
            desc = "Deploy custom virtual presenter guides, professional voice cloned walkthroughs, and responsive webhook automations to increase operational velocity and conversion rates."

        # Compile deliverables cards dynamically
        cards_html = ""
        for card_title, card_desc in info["cards"]:
            cards_html += f"""
          <div class="card service-card" style="align-items: flex-start; text-align: left; padding: 2rem;">
            <div class="icon" style="background: rgba(214,173,45,0.15); color: var(--accent); width: 48px; height: 48px; display: grid; place-items: center; border-radius: 50%; margin-bottom: 1.25rem;"><i class="fa-solid fa-circle-check"></i></div>
            <h3 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--text-primary);">{card_title}</h3>
            <p style="margin: 0; font-size: 0.9rem; line-height: 1.6; color: var(--text-secondary);">{card_desc}</p>
          </div>"""

        hero_image_map = {
            "search-marketing": "assets/search-marketing-hero.png",
            "performance-marketing": "assets/performance-marketing-hero.png",
            "creative-services": "assets/creative-services-hero.png",
            "ai-solutions": "assets/ai-solutions-hero.png",
            "hire-marketing-freelancers": "assets/hire-marketing-freelancers-hero.png"
        }
        hero_img = hero_image_map.get(slug, f"assets/{slug}-hero.png")

        formatted_heading = heading.replace('SEO & Search Engine Optimization:', '<span class="text-gradient">SEO &amp; Search Optimization:</span>').replace('Performance Ads & Funnel Optimization:', '<span class="text-gradient">Performance Ads &amp; Funnels:</span>').replace('Creative Production & Visual Branding:', '<span class="text-gradient">Creative Production &amp; Branding:</span>').replace('AI Marketing Solutions & Automation:', '<span class="text-gradient">AI Marketing Solutions:</span>')

        if slug == "hire-marketing-freelancers":
            body_html = f"""  <main id="main">
    <!-- Hero Section -->
    <section class="hero">
      <div class="hero-grid">
        <div class="hero-copy">
          <span class="eyebrow">Premium On-Demand Talent</span>
          <h1>Hire Premium <span class="text-gradient">Digital Marketing Freelancers</span> in India</h1>
          <div class="hero-divider"></div>
          <p class="lead">{desc}</p>
          <div class="cta-row" style="display: flex; gap: 1rem; flex-wrap: wrap;">
            <a class="btn btn-primary" href="#contact"><i class="fa-solid fa-calendar-check" style="margin-right: 8px;"></i> Book Consultation</a>
            <a class="btn btn-outline" href="#deliverables"><i class="fa-solid fa-list-check" style="margin-right: 8px;"></i> View Specializations</a>
          </div>
        </div>
        <div class="hero-image-wrap">
          <img src="{hero_img}" alt="Aesthetic workspace highlighting premium marketing freelancers network" fetchpriority="high">
        </div>
      </div>
    </section>

    <!-- Editorial Intro Section -->
    <section class="section soft" style="padding: 70px 0; background: var(--bg-secondary);">
      <div class="container" style="max-width: 800px; margin: 0 auto; text-align: center; display: flex; flex-direction: column; gap: 1.5rem; padding: 0 1.5rem;">
        <span class="eyebrow">The On-Demand Edge</span>
        <h2 style="font-size: clamp(1.8rem, 3.5vw, 2.8rem); line-height: 1.2; margin: 0;">Elite Talent. Zero Bureaucracy. Vetted Execution.</h2>
        <p style="font-size: 1.05rem; color: var(--text-secondary); line-height: 1.75; margin: 0;">Traditional digital marketing agencies are slow, expensive, and often delegate your project to junior interns. General freelance platforms are overcrowded, requiring hours of screening and bidding wars.</p>
        <p style="font-size: 1.05rem; color: var(--text-secondary); line-height: 1.75; margin: 0;">JABZEN bridges this gap. We provide a curated, high-end ecosystem of freelance specialists who operate as direct partners. You get specialized expertise, direct access to the doer, and results-based accountability.</p>
      </div>
    </section>

    <!-- Deliverables Scope Section -->
    <section class="section" id="deliverables" style="padding: 70px 0;">
      <div class="container">
        <div class="section-head" style="text-align: center; margin-bottom: 3.5rem; display: flex; flex-direction: column; gap: 0.5rem; align-items: center;">
          <p class="eyebrow" style="margin: 0;">Specialist Networks</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0;">Marketing &amp; Tech Capabilities We Deploy</h2>
          <p style="color: var(--text-secondary); max-width: 600px; margin: 0.5rem auto 0; font-size: 0.95rem; text-align: center;">Vetted independent freelancers matching specific commercial targets for your campaigns.</p>
        </div>
        <div class="grid grid-2" style="margin-bottom: 3rem;">
          {cards_html}
        </div>
      </div>
    </section>

    <!-- Industries We Serve Section -->
    <section class="section soft" id="industries" style="padding: 70px 0; background: var(--soft);">
      <div class="container">
        <div class="section-head" style="text-align: center; margin-bottom: 3.5rem; display: flex; flex-direction: column; gap: 0.5rem; align-items: center;">
          <p class="eyebrow" style="margin: 0;">Market Focus</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0;">Industries We Help Scale</h2>
          <p style="color: var(--text-secondary); max-width: 600px; margin: 0.5rem auto 0; font-size: 0.95rem; text-align: center;">Tailoring freelance campaigns to matching vertical channels for scalable outcomes.</p>
        </div>
        <div class="grid grid-3">
          <div class="card" style="padding: 2.25rem; text-align: left;">
            <div class="icon" style="background: rgba(111,143,114,0.12); color: var(--brand-primary); width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; margin-bottom: 1.25rem;"><i class="fa-solid fa-house-chimney"></i></div>
            <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--text-primary);">Real Estate &amp; Builders</h3>
            <p style="margin: 0; font-size: 0.88rem; line-height: 1.5; color: var(--text-secondary);">Lead generation pipelines, local maps visibility, and social campaigns for property developers.</p>
          </div>
          <div class="card" style="padding: 2.25rem; text-align: left;">
            <div class="icon" style="background: rgba(111,143,114,0.12); color: var(--brand-primary); width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; margin-bottom: 1.25rem;"><i class="fa-solid fa-laptop-code"></i></div>
            <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--text-primary);">SaaS &amp; Tech Platforms</h3>
            <p style="margin: 0; font-size: 0.88rem; line-height: 1.5; color: var(--text-secondary);">Product-led growth setups, SEO keyword mapping, content grids, and React dashboard engineering.</p>
          </div>
          <div class="card" style="padding: 2.25rem; text-align: left;">
            <div class="icon" style="background: rgba(111,143,114,0.12); color: var(--brand-primary); width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; margin-bottom: 1.25rem;"><i class="fa-solid fa-cart-shopping"></i></div>
            <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--text-primary);">E-commerce Brands</h3>
            <p style="margin: 0; font-size: 0.88rem; line-height: 1.5; color: var(--text-secondary);">Meta Ads, direct-response graphic design, email flows, and speed optimization for WooCommerce.</p>
          </div>
          <div class="card" style="padding: 2.25rem; text-align: left;">
            <div class="icon" style="background: rgba(111,143,114,0.12); color: var(--brand-primary); width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; margin-bottom: 1.25rem;"><i class="fa-solid fa-user-tie"></i></div>
            <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--text-primary);">B2B Consultancies</h3>
            <p style="margin: 0; font-size: 0.88rem; line-height: 1.5; color: var(--text-secondary);">LinkedIn personal branding, authority content production, and cold inquiry automations.</p>
          </div>
          <div class="card" style="padding: 2.25rem; text-align: left;">
            <div class="icon" style="background: rgba(111,143,114,0.12); color: var(--brand-primary); width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; margin-bottom: 1.25rem;"><i class="fa-solid fa-graduation-cap"></i></div>
            <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--text-primary);">Professional Education</h3>
            <p style="margin: 0; font-size: 0.88rem; line-height: 1.5; color: var(--text-secondary);">High-intent search ads, visual explainer video production, and student onboarding funnels.</p>
          </div>
          <div class="card" style="padding: 2.25rem; text-align: left;">
            <div class="icon" style="background: rgba(111,143,114,0.12); color: var(--brand-primary); width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; margin-bottom: 1.25rem;"><i class="fa-solid fa-utensils"></i></div>
            <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--text-primary);">Premium Brands &amp; Hospitality</h3>
            <p style="margin: 0; font-size: 0.88rem; line-height: 1.5; color: var(--text-secondary);">Cinematic short video assets, visual design upgrades, and premium placement campaigns.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Process Timeline Section -->
    <section class="section" id="process" style="padding: 70px 0;">
      <div class="container">
        <div class="section-head" style="text-align: center; margin-bottom: 3.5rem; display: flex; flex-direction: column; gap: 0.5rem; align-items: center;">
          <p class="eyebrow" style="margin: 0;">Execution Roadmap</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0;">How We Work Together to Achieve Results</h2>
          <p style="color: var(--text-secondary); max-width: 600px; margin: 0.5rem auto 0; font-size: 0.95rem; text-align: center;">Our clean process roadmap keeps our collaboration fast, transparent, and focused on target milestones.</p>
        </div>
        <div class="timeline" style="max-width: 800px; margin: 0 auto;">
          <div class="timeline-item" style="position: relative; padding-left: 3.5rem; margin-bottom: 2.5rem;">
            <div class="timeline-badge" style="position: absolute; left: 11px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: var(--card-bg); border: 4px solid var(--accent); z-index: 2;"></div>
            <div class="timeline-content">
              <h3 style="color: var(--accent); font-size: 1.25rem; font-weight: 700; margin: 0 0 0.25rem;">Phase 1: Scope Definition &amp; Matching</h3>
              <small style="display: block; color: var(--text-secondary); margin-bottom: 0.5rem; font-weight: 700; font-size: 0.82rem;">Week 1</small>
              <p style="margin: 0; font-size: 0.92rem; color: var(--text-secondary); line-height: 1.6;">We analyze your project goals and requirements. We map out key deliverables and matching independent specialists from our network (e.g., matching a React developer or Google Ads expert to your stack).</p>
            </div>
          </div>
          <div class="timeline-item" style="position: relative; padding-left: 3.5rem; margin-bottom: 2.5rem;">
            <div class="timeline-badge" style="position: absolute; left: 11px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: var(--card-bg); border: 4px solid var(--accent); z-index: 2;"></div>
            <div class="timeline-content">
              <h3 style="color: var(--accent); font-size: 1.25rem; font-weight: 700; margin: 0 0 0.25rem;">Phase 2: Strategy Setup &amp; Kickoff</h3>
              <small style="display: block; color: var(--text-secondary); margin-bottom: 0.5rem; font-weight: 700; font-size: 0.82rem;">Weeks 2-3</small>
              <p style="margin: 0; font-size: 0.92rem; color: var(--text-secondary); line-height: 1.6;">We set up campaign structures, attribution tracking loops, editorial calendars, or staging sandboxes. You communicate directly with the freelance doer on Slack/WhatsApp to align design requirements and brand voice.</p>
            </div>
          </div>
          <div class="timeline-item" style="position: relative; padding-left: 3.5rem;">
            <div class="timeline-badge" style="position: absolute; left: 11px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: var(--card-bg); border: 4px solid var(--accent); z-index: 2;"></div>
            <div class="timeline-content">
              <h3 style="color: var(--accent); font-size: 1.25rem; font-weight: 700; margin: 0 0 0.25rem;">Phase 3: Milestone Delivery &amp; Weekly Sprints</h3>
              <small style="display: block; color: var(--text-secondary); margin-bottom: 0.5rem; font-weight: 700; font-size: 0.82rem;">Ongoing Retention</small>
              <p style="margin: 0; font-size: 0.92rem; color: var(--text-secondary); line-height: 1.6;">We deploy ad creative variations, write optimized content pieces, run index checks, or push code. We execute tasks in structured weekly sprints with transparent progress logs.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Why Choose JABZEN Section -->
    <section class="section soft" id="benefits" style="padding: 70px 0; background: var(--soft);">
      <div class="container split" style="align-items: center; display: grid; gap: 3rem; grid-template-columns: 1.1fr 0.9fr;">
        <div style="text-align: left;">
          <p class="eyebrow" style="margin: 0 0 0.75rem;">Why JABZEN Freelancers</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0 0 1rem; line-height: 1.15;">Vetted Marketing Freelancers, Zero Latency</h2>
          <p style="margin: 0 0 1.5rem; color: var(--text-secondary); font-size: 0.95rem; line-height: 1.6;">Get high-end expertise and custom campaign solutions without monthly agency retainers or platforms service fees.</p>
          <ul style="list-style: none; padding: 0; display: grid; gap: 1rem; margin: 0;">
            <li style="display: flex; align-items: flex-start; gap: 10px; color: var(--text-primary); font-size: 0.92rem; line-height: 1.5;">
              <i class="fa-solid fa-circle-check" style="color: var(--accent); margin-top: 4px; flex-shrink: 0;"></i>
              <span><strong>Pre-vetted Expertise:</strong> Skip vetting hundreds of candidates. We match you with proven specialists who have 5+ years of active client success.</span>
            </li>
            <li style="display: flex; align-items: flex-start; gap: 10px; color: var(--text-primary); font-size: 0.92rem; line-height: 1.5;">
              <i class="fa-solid fa-circle-check" style="color: var(--accent); margin-top: 4px; flex-shrink: 0;"></i>
              <span><strong>Direct Channels:</strong> Work directly with your matched freelance specialist on Slack or WhatsApp. No client service gatekeepers slowing execution down.</span>
            </li>
            <li style="display: flex; align-items: flex-start; gap: 10px; color: var(--text-primary); font-size: 0.92rem; line-height: 1.5;">
              <i class="fa-solid fa-circle-check" style="color: var(--accent); margin-top: 4px; flex-shrink: 0;"></i>
              <span><strong>Hybrid Execution Models:</strong> Hire freelancers as individual consultants or assemble a small, integrated team (e.g. SEO writer + developer + ad manager) to run your entire growth stack.</span>
            </li>
          </ul>
        </div>
        
        <!-- Value metrics container -->
        <div style="background: var(--card-bg); border: 1px solid var(--line); padding: 2.5rem; border-radius: var(--radius); display: flex; flex-direction: column; gap: 1.5rem; box-shadow: var(--shadow);">
          <div style="display: flex; align-items: center; gap: 1rem;">
            <div class="icon" style="background: rgba(214,173,45,0.1); color: var(--accent); width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; margin: 0;"><i class="fa-solid fa-chart-line"></i></div>
            <h3 style="margin: 0; font-size: 1.2rem; color: var(--text-primary);">Network Performance</h3>
          </div>
          <p style="margin: 0; font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6;">Our freelance engagements deliver measurable client conversions and clean brand authority marks.</p>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; border-top: 1px solid var(--line); padding-top: 1.5rem; margin-top: 0.5rem;">
            <div>
              <strong style="color: var(--accent); font-size: 1.8rem; display: block; font-family: Poppins, sans-serif; font-weight: 800; line-height: 1;">2.8x</strong>
              <span style="font-size: 0.78rem; color: var(--text-secondary); display: block; margin-top: 4px;">Average ROAS</span>
            </div>
            <div>
              <strong style="color: var(--accent); font-size: 1.8rem; display: block; font-family: Poppins, sans-serif; font-weight: 800; line-height: 1;">100%</strong>
              <span style="font-size: 0.78rem; color: var(--text-secondary); display: block; margin-top: 4px;">Direct Dev Access</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- FAQ Section (21 Items) -->
    <section class="faq-section" id="faq" style="padding: 70px 0;">
      <div class="container">
        <div class="faq-intro" style="text-align: center; margin-bottom: 4rem;">
          <span class="eyebrow">Common Enquiries</span>
          <h2 style="font-size: clamp(2rem, 4vw, 3rem); font-weight: 800; margin: 0;">Frequently Asked Questions</h2>
          <p style="color: var(--text-secondary); max-width: 600px; margin: 0.5rem auto 0; font-size: 0.95rem;">Clear insights about hiring freelance marketers, developers, and designers.</p>
        </div>
        <div class="faq-list" style="max-width: 800px; margin: 0 auto;">
          <div class="faq-item">
            <button class="faq-question" type="button">
              What core marketing services can I hire freelancers for?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>You can hire vetted freelancers for search engine optimization (SEO), local SEO, content writing, copywriting, paid acquisition (Meta Ads, Google Ads), performance marketing, email marketing, creative production (video editing, graphic design, branding), and website development (React, WordPress, MERN stack).</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Why should I hire digital marketing freelancers in India via JABZEN instead of using Upwork or Fiverr?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Upwork and Fiverr are general marketplaces flooded with low-cost bids, requiring you to manually screen profiles, negotiate, and manage quality. JABZEN provides a pre-vetted, elite network of independent specialists with proven track records. You work directly with top-tier talent, avoiding agency overhead and platform fees, with structured weekly milestone sprints.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Do you have local freelancers available in Lucknow, Delhi NCR, and Noida?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes. We have active local marketing freelancers and website developers based in Lucknow, Delhi NCR, Noida, and Gurgaon. They understand local regional search patterns and can coordinate in real-time or meet locally for planning audits.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Can I hire freelance specialists in other metro cities like Bangalore, Mumbai, Hyderabad, and Pune?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Absolutely. Our network includes seasoned professionals across major Indian tech and commercial hubs, including Bangalore, Mumbai, Pune, Chennai, Hyderabad, and Ahmedabad, serving clients globally.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              How does hiring a remote freelancer in India work for international clients?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>We support businesses worldwide. Our freelance specialists align their communication, reporting, and weekly standup cadences to your local time zone (EST, GMT, PST, etc.), delivering high-value execution at highly competitive Indian freelance rates.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Can I hire a freelance social media manager to handle Instagram, Facebook, and LinkedIn growth?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes. You can hire a dedicated freelance social media manager who specializes in content calendars, graphic design, copywriting, and organic engagement strategies for Instagram, Facebook, LinkedIn, and Twitter (X).</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Do you provide freelance video editors for short-form content like YouTube Shorts and Instagram Reels?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes. Creative production is a core strength. You can hire video editors to script high-retention hooks, apply dynamic caption styling, sound overlays, and complete viral post-production for short-form vertical media.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              How do I hire a freelance SEO expert to rank our local business in specific cities?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>You can hire a freelance SEO expert specializing in local search optimization. They manage your Google Business Profile, target localized search intent (e.g., in Noida, Gurgaon, or Lucknow), build directory citations, and establish local search dominance.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Do your freelance SEO specialists optimize for AI search engines like ChatGPT, Gemini, and Perplexity?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes. Our SEO experts use cutting-edge Generative Engine Optimization (GEO) and Answer Engine Optimization (AEO) frameworks. We optimize schemas, structure QA elements, and target semantic terms so your brand is cited inside AI search outputs and Google AI Overviews.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Can I hire a freelance website developer for custom React or WordPress development?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes, we provide full-stack developers. You can hire a React developer for speed-critical glassmorphic web apps, a WordPress developer for marketing layouts and corporate sites, or MERN stack developers for customized database dashboards.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              What is the typical pricing model when hiring digital marketing freelancers in India?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>We work on a flat, weekly or monthly milestone-driven retainer structure. This eliminates hourly tracking disputes and ensures you know exactly what assets (e.g., ad creatives, blog posts, code commits) are deployed each week.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Can I hire a freelance content writer or copywriter for sales copies and blog posts?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes. Our freelance copywriters and content writers specialize in direct-response copy, email marketing campaigns, sales pages, and SEO-optimized editorial blog posts designed to convert search traffic.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              How do you ensure the experience and E-E-A-T of freelancers?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>We only accept freelancers with a minimum of 5 years of active client execution. Every specialist undergoes a review of live project files, past campaign logs, and revenue attribution metrics before joining our network.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Can I hire freelance Google Ads and Meta Ads experts to launch and scale our paid funnels?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes, you can hire dedicated performance ads freelancers. They design ad graphics, write direct-response copy, configure Meta pixel attributions, and manage budgets to maximize ROAS.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              What is the timeline to onboard a freelance marketing consultant or specialist?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Onboarding is fast. After a brief discovery call to map scope, we can match you with the right freelance specialist and begin strategy audits within 3 to 5 business days.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Do your freelancers sign non-disclosure agreements (NDAs)?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes. We prioritize your IP and data security. All freelance specialists sign comprehensive NDAs before gaining access to your accounts, analytics, or staging repositories.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              How do we manage communication and updates?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>You communicate directly with your matched freelancer via a dedicated Slack channel or WhatsApp loop. This ensures instant messaging, quick feedback cycles, and zero agency bureaucratic delay.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Can I hire a single freelance marketing consultant to design our strategy, and then hire specialist executors?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Yes. You can hire an experienced marketing consultant to run audit roadmaps and map out your funnel first. Once strategy is set, we can match you with ad managers, designers, or writers to execute.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              Is there a minimum commitment required when hiring freelancers?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>We operate on simple monthly agreements. There are no long-term locked-in contracts, giving you the flexibility to scale team size up or down depending on your current marketing budget.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              What metrics do we track to measure freelance campaign success?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>We focus on bottom-line business metrics: cost-per-acquisition (CPA), qualified leads generated, booked consultations, return on ad spend (ROAS), and organic search visibility trends.</p>
            </div>
          </div>

          <div class="faq-item">
            <button class="faq-question" type="button">
              What is the first step to get started?
              <span class="faq-icon">&darr;</span>
            </button>
            <div class="faq-answer">
              <p>Simply fill out the consultation booking form on this page or message us directly via WhatsApp. We will schedule a free discovery call to review your target outcomes and outline your freelance requirements.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Lead Generation Form Section -->
    <section class="section soft" id="contact" style="padding: 70px 0; background: var(--soft);">
      <div class="container split" style="display: grid; gap: 3rem; grid-template-columns: 1.15fr 0.85fr;">
        <div style="text-align: left;">
          <p class="eyebrow" style="margin: 0 0 0.75rem;">Strategy Call</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0 0 1rem; line-height: 1.15;">Let's Assemble Your Growth Team</h2>
          <p style="margin: 0; color: var(--text-secondary); font-size: 0.95rem; line-height: 1.6;">Book a consultation call. We will review your conversion goals, assess scope, and match you with premium freelance marketing and dev experts to scale your operations.</p>
        </div>
        <form class="form-wrap" data-lead-form style="background: var(--card-bg); border-color: var(--line); margin: 0;">
          <div class="form-grid" style="grid-template-columns: 1fr;">
            <div class="field">
              <label for="lead-name" style="color: var(--text-primary);">Full Name</label>
              <input id="lead-name" name="name" autocomplete="name" required placeholder="Type your name">
            </div>
            <div class="field">
              <label for="lead-phone" style="color: var(--text-primary);">Phone Number</label>
              <input id="lead-phone" name="phone" type="tel" autocomplete="tel" required placeholder="+91 99999 99999">
            </div>
          </div>
          <button class="btn btn-primary" type="submit" style="width: 100%; margin-top: 1.5rem;">Book Free Consultation</button>
          <p class="success-message" data-success-message style="color: var(--accent); font-weight: 700; margin-top: 1rem; text-align: center; display: none;">Thanks! Booking consultation call on WhatsApp...</p>
        </form>
      </div>
    </section>

    <!-- Schema Recommendations -->
    <script type="application/ld+json">
    {{
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        {{
          "@type": "Question",
          "name": "What core marketing services can I hire freelancers for?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "You can hire vetted freelancers for search engine optimization (SEO), local SEO, content writing, copywriting, paid acquisition (Meta Ads, Google Ads), performance marketing, email marketing, creative production (video editing, graphic design, branding), and website development (React, WordPress, MERN stack)."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Why should I hire digital marketing freelancers in India via JABZEN instead of using Upwork or Fiverr?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Upwork and Fiverr are general marketplaces flooded with low-cost bids, requiring you to manually screen profiles, negotiate, and manage quality. JABZEN provides a pre-vetted, elite network of independent specialists with proven track records. You work directly with top-tier talent, avoiding agency overhead and platform fees, with structured weekly milestone sprints."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Do you have local freelancers available in Lucknow, Delhi NCR, and Noida?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes. We have active local marketing freelancers and website developers based in Lucknow, Delhi NCR, Noida, and Gurgaon. They understand local regional search patterns and can coordinate in real-time or meet locally for planning audits."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Can I hire freelance specialists in other metro cities like Bangalore, Mumbai, Hyderabad, and Pune?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Absolutely. Our network includes seasoned professionals across major Indian tech and commercial hubs, including Bangalore, Mumbai, Pune, Chennai, Hyderabad, and Ahmedabad, serving clients globally."
          }}
        }},
        {{
          "@type": "Question",
          "name": "How does hiring a remote freelancer in India work for international clients?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "We support businesses worldwide. Our freelance specialists align their communication, reporting, and weekly standup cadences to your local time zone (EST, GMT, PST, etc.), delivering high-value execution at highly competitive Indian freelance rates."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Can I hire a freelance social media manager to handle Instagram, Facebook, and LinkedIn growth?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes. You can hire a dedicated freelance social media manager who specializes in content calendars, graphic design, copywriting, and organic engagement strategies for Instagram, Facebook, LinkedIn, and Twitter (X)."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Do you provide freelance video editors for short-form content like YouTube Shorts and Instagram Reels?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes. Creative production is a core strength. You can hire video editors to script high-retention hooks, apply dynamic caption styling, sound overlays, and complete viral post-production for short-form vertical media."
          }}
        }},
        {{
          "@type": "Question",
          "name": "How do I hire a freelance SEO expert to rank our local business in specific cities?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "You can hire a freelance SEO expert specializing in local search optimization. They manage your Google Business Profile, target localized search intent (e.g., in Noida, Gurgaon, or Lucknow), build directory citations, and establish local search dominance."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Do your freelance SEO specialists optimize for AI search engines like ChatGPT, Gemini, and Perplexity?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes. Our SEO experts use cutting-edge Generative Engine Optimization (GEO) and Answer Engine Optimization (AEO) frameworks. We optimize schemas, structure QA elements, and target semantic terms so your brand is cited inside AI search outputs and Google AI Overviews."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Can I hire a freelance website developer for custom React or WordPress development?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes, we provide full-stack developers. You can hire a React developer for speed-critical glassmorphic web apps, a WordPress developer for marketing layouts and corporate sites, or MERN stack developers for customized database dashboards."
          }}
        }},
        {{
          "@type": "Question",
          "name": "What is the typical pricing model when hiring digital marketing freelancers in India?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "We work on a flat, weekly or monthly milestone-driven retainer structure. This eliminates hourly tracking disputes and ensures you know exactly what assets (e.g., ad creatives, blog posts, code commits) are deployed each week."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Can I hire a freelance content writer or copywriter for sales copies and blog posts?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes. Our freelance copywriters and content writers specialize in direct-response copy, email marketing campaigns, sales pages, and SEO-optimized editorial blog posts designed to convert search traffic."
          }}
        }},
        {{
          "@type": "Question",
          "name": "How do you ensure the experience and E-E-A-T of freelancers?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "We only accept freelancers with a minimum of 5 years of active client execution. Every specialist undergoes a review of live project files, past campaign logs, and revenue attribution metrics before joining our network."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Can I hire freelance Google Ads and Meta Ads experts to launch and scale our paid funnels?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes, you can hire dedicated performance ads freelancers. They design ad graphics, write direct-response copy, configure Meta pixel attributions, and manage budgets to maximize ROAS."
          }}
        }},
        {{
          "@type": "Question",
          "name": "What is the timeline to onboard a freelance marketing consultant or specialist?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Onboarding is fast. After a brief discovery call to map scope, we can match you with the right freelance specialist and begin strategy audits within 3 to 5 business days."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Do your freelancers sign non-disclosure agreements (NDAs)?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes. We prioritize your IP and data security. All freelance specialists sign comprehensive NDAs before gaining access to your accounts, analytics, or staging repositories."
          }}
        }},
        {{
          "@type": "Question",
          "name": "How do we manage communication and updates?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "You communicate directly with your matched freelancer via a dedicated Slack channel or WhatsApp loop. This ensures instant messaging, quick feedback cycles, and zero agency bureaucratic delay."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Can I hire a single freelance marketing consultant to design our strategy, and then hire specialist executors?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Yes. You can hire an experienced marketing consultant to run audit roadmaps and map out your funnel first. Once strategy is set, we can match you with ad managers, designers, or writers to execute."
          }}
        }},
        {{
          "@type": "Question",
          "name": "Is there a minimum commitment required when hiring freelancers?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "We operate on simple monthly agreements. There are no long-term locked-in contracts, giving you the flexibility to scale team size up or down depending on your current marketing budget."
          }}
        }},
        {{
          "@type": "Question",
          "name": "What metrics do we track to measure freelance campaign success?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "We focus on bottom-line business metrics: cost-per-acquisition (CPA), qualified leads generated, booked consultations, return on ad spend (ROAS), and organic search visibility trends."
          }}
        }},
        {{
          "@type": "Question",
          "name": "What is the first step to get started?",
          "acceptedAnswer": {{
            "@type": "Answer",
            "text": "Simply fill out the consultation booking form on this page or message us directly via WhatsApp. We will schedule a free discovery call to review your target outcomes and outline your freelance requirements."
          }}
        }}
      ]
    }}
    </script>

    <script type="application/ld+json">
    {{
      "@context": "https://schema.org",
      "@type": "ProfessionalService",
      "name": "JABZEN",
      "image": "https://jabzen.com/assets/logo-monogram.png",
      "url": "https://jabzen.com/hire-marketing-freelancers",
      "telephone": "+918840863659",
      "priceRange": "$$",
      "address": {{
        "@type": "PostalAddress",
        "addressLocality": "Lucknow",
        "addressRegion": "Uttar Pradesh",
        "addressCountry": "IN"
      }},
      "areaServed": [
        {{"@type": "City", "name": "Lucknow"}},
        {{"@type": "City", "name": "Delhi NCR"}},
        {{"@type": "City", "name": "Noida"}},
        {{"@type": "City", "name": "Gurgaon"}},
        {{"@type": "City", "name": "Bangalore"}},
        {{"@type": "City", "name": "Mumbai"}},
        {{"@type": "City", "name": "Hyderabad"}},
        {{"@type": "City", "name": "Pune"}},
        {{"@type": "City", "name": "Chennai"}},
        {{"@type": "City", "name": "Ahmedabad"}},
        {{"@type": "Country", "name": "India"}}
      ]
    }}
    </script>

    <script type="application/ld+json">
    {{
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {{
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": "https://jabzen.com/"
        }},
        {{
          "@type": "ListItem",
          "position": 2,
          "name": "Hire Freelancers",
          "item": "https://jabzen.com/hire-marketing-freelancers"
        }}
      ]
    }}
    </script>
  </main>
"""
        else:
            body_html = f"""  <main id="main">
    <!-- Hero Section -->
    <section class="hero">
      <div class="hero-grid">
        <div class="hero-copy">
          <span class="eyebrow">Premium Service Offering</span>
          <h1>{formatted_heading}</h1>
          <div class="hero-divider"></div>
          <p class="lead">{desc}</p>
          <div class="cta-row" style="display: flex; gap: 1rem; flex-wrap: wrap;">
            <a class="btn btn-primary" href="#contact"><i class="fa-solid fa-calendar-check" style="margin-right: 8px;"></i> Book Consultation</a>
            <a class="btn btn-outline" href="#deliverables"><i class="fa-solid fa-list-check" style="margin-right: 8px;"></i> View Scope &amp; Deliverables</a>
          </div>
        </div>
        <div class="hero-image-wrap">
          <img src="{hero_img}" alt="{heading}">
        </div>
      </div>
    </section>

    <!-- Deliverables Scope Section -->
    <section class="section" id="deliverables" style="padding: 60px 0;">
      <div class="container">
        <div class="section-head" style="text-align: center; margin-bottom: 3.5rem; display: flex; flex-direction: column; gap: 0.5rem; align-items: center;">
          <p class="eyebrow" style="margin: 0;">Service Scope</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0;">What We Deliver to Scale Your Business</h2>
          <p style="color: var(--text-secondary); max-width: 600px; margin: 0.5rem auto 0; font-size: 0.95rem; text-align: center;">Specific, action-oriented execution fields designed to drive traffic, visibility, and direct inquiries.</p>
        </div>
        <div class="grid grid-3">
          {cards_html}
        </div>
      </div>
    </section>

    <!-- Process Timeline Section -->
    <section class="section soft" id="process" style="padding: 70px 0; background: var(--soft);">
      <div class="container">
        <div class="section-head" style="text-align: center; margin-bottom: 3.5rem; display: flex; flex-direction: column; gap: 0.5rem; align-items: center;">
          <p class="eyebrow" style="margin: 0;">Execution Roadmap</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0;">How We Work Together to Achieve Results</h2>
          <p style="color: var(--text-secondary); max-width: 600px; margin: 0.5rem auto 0; font-size: 0.95rem; text-align: center;">Our clean process roadmap keeps our collaboration fast, transparent, and focused on target milestones.</p>
        </div>
        <div class="timeline" style="max-width: 800px; margin: 0 auto;">
          <div class="timeline-item" style="position: relative; padding-left: 3.5rem; margin-bottom: 2.5rem;">
            <div class="timeline-badge" style="position: absolute; left: 11px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: var(--card-bg); border: 4px solid var(--accent); z-index: 2;"></div>
            <div class="timeline-content">
              <h3 style="color: var(--accent); font-size: 1.25rem; font-weight: 700; margin: 0 0 0.25rem;">Phase 1: Discovery & Strategy Audit</h3>
              <small style="display: block; color: var(--text-secondary); margin-bottom: 0.5rem; font-weight: 700; font-size: 0.82rem;">Week 1</small>
              <p style="margin: 0; font-size: 0.92rem; color: var(--text-secondary); line-height: 1.6;">We audit your current organic search positioning, paid campaign logs, or creative styles. We then prepare a competitive audit and mapping list containing specific priorities.</p>
            </div>
          </div>
          <div class="timeline-item" style="position: relative; padding-left: 3.5rem; margin-bottom: 2.5rem;">
            <div class="timeline-badge" style="position: absolute; left: 11px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: var(--card-bg); border: 4px solid var(--accent); z-index: 2;"></div>
            <div class="timeline-content">
              <h3 style="color: var(--accent); font-size: 1.25rem; font-weight: 700; margin: 0 0 0.25rem;">Phase 2: Implementation & Launch</h3>
              <small style="display: block; color: var(--text-secondary); margin-bottom: 0.5rem; font-weight: 700; font-size: 0.82rem;">Weeks 2-3</small>
              <p style="margin: 0; font-size: 0.92rem; color: var(--text-secondary); line-height: 1.6;">We build high-converting glassmorphic landing pages, write expert copywriting grids, configure AI models/voice clones, or design ad creatives. We verify page speeds and analytics before setting the funnel live.</p>
            </div>
          </div>
          <div class="timeline-item" style="position: relative; padding-left: 3.5rem;">
            <div class="timeline-badge" style="position: absolute; left: 11px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: var(--card-bg); border: 4px solid var(--accent); z-index: 2;"></div>
            <div class="timeline-content">
              <h3 style="color: var(--accent); font-size: 1.25rem; font-weight: 700; margin: 0 0 0.25rem;">Phase 3: Weekly Optimization & Scaling</h3>
              <small style="display: block; color: var(--text-secondary); margin-bottom: 0.5rem; font-weight: 700; font-size: 0.82rem;">Ongoing Retention</small>
              <p style="margin: 0; font-size: 0.92rem; color: var(--text-secondary); line-height: 1.6;">We monitor conversion logs, run test variations on ad creatives, adjust bids or search indices, and send clean, transparent dashboard reports on a fixed weekly cadence.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Why Choose JABZEN Section -->
    <section class="section" id="benefits" style="padding: 70px 0;">
      <div class="container split" style="align-items: center; display: grid; gap: 3rem; grid-template-columns: 1.1fr 0.9fr;">
        <div style="text-align: left;">
          <p class="eyebrow" style="margin: 0 0 0.75rem;">Why Choose JABZEN</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0 0 1rem; line-height: 1.15;">A Human-First Approach to Modern Digital Growth</h2>
          <p style="margin: 0 0 1.5rem; color: var(--text-secondary); font-size: 0.95rem; line-height: 1.6;">We replace empty promises and vague metrics with structured deliverables, clear conversion optimization workflows, and direct contact options.</p>
          <ul style="list-style: none; padding: 0; display: grid; gap: 1rem; margin: 0;">
            <li style="display: flex; align-items: flex-start; gap: 10px; color: var(--text-primary); font-size: 0.92rem; line-height: 1.5;">
              <i class="fa-solid fa-circle-check" style="color: var(--accent); margin-top: 4px; flex-shrink: 0;"></i>
              <span><strong>Milestone-driven retainers:</strong> Know exactly what assets are generated and deployed weekly.</span>
            </li>
            <li style="display: flex; align-items: flex-start; gap: 10px; color: var(--text-primary); font-size: 0.92rem; line-height: 1.5;">
              <i class="fa-solid fa-circle-check" style="color: var(--accent); margin-top: 4px; flex-shrink: 0;"></i>
              <span><strong>Direct communications:</strong> Direct connections to your specialist via WhatsApp/Slack without sales gatekeepers.</span>
            </li>
            <li style="display: flex; align-items: flex-start; gap: 10px; color: var(--text-primary); font-size: 0.92rem; line-height: 1.5;">
              <i class="fa-solid fa-circle-check" style="color: var(--accent); margin-top: 4px; flex-shrink: 0;"></i>
              <span><strong>AIO/GEO readiness:</strong> Funnels built to capture search rankings and AI citations from tools like Gemini and ChatGPT.</span>
            </li>
          </ul>
        </div>
        
        <!-- Value metrics container -->
        <div style="background: var(--card-bg); border: 1px solid var(--line); padding: 2.5rem; border-radius: var(--radius); display: flex; flex-direction: column; gap: 1.5rem; box-shadow: var(--shadow);">
          <div style="display: flex; align-items: center; gap: 1rem;">
            <div class="icon" style="background: rgba(214,173,45,0.1); color: var(--accent); width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; margin: 0;"><i class="fa-solid fa-chart-line"></i></div>
            <h3 style="margin: 0; font-size: 1.2rem; color: var(--text-primary);">Funnel Performance Metrics</h3>
          </div>
          <p style="margin: 0; font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6;">Our client engagements target core revenue and visibility improvements rather than simple raw clicks.</p>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; border-top: 1px solid var(--line); padding-top: 1.5rem; margin-top: 0.5rem;">
            <div>
              <strong style="color: var(--accent); font-size: 1.8rem; display: block; font-family: Poppins, sans-serif; font-weight: 800; line-height: 1;">2.4x</strong>
              <span style="font-size: 0.78rem; color: var(--text-secondary); display: block; margin-top: 4px;">Average ROAS</span>
            </div>
            <div>
              <strong style="color: var(--accent); font-size: 1.8rem; display: block; font-family: Poppins, sans-serif; font-weight: 800; line-height: 1;">75%</strong>
              <span style="font-size: 0.78rem; color: var(--text-secondary); display: block; margin-top: 4px;">Search Visibility Increase</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Lead Generation Form Section -->
    <section class="section soft" id="contact" style="padding: 70px 0; background: var(--soft);">
      <div class="container split" style="display: grid; gap: 3rem; grid-template-columns: 1.15fr 0.85fr;">
        <div style="text-align: left;">
          <p class="eyebrow" style="margin: 0 0 0.75rem;">Strategy Call</p>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.5rem); margin: 0 0 1rem; line-height: 1.15;">Let's Connect This Service to Your Live Sales Channels</h2>
          <p style="margin: 0; color: var(--text-secondary); font-size: 0.95rem; line-height: 1.6;">Schedule a free strategy consultation call. We will review your current ad accounts, website performance, or search keywords and map out a customized action list.</p>
        </div>
        <form class="form-wrap" data-lead-form style="background: var(--card-bg); border-color: var(--line); margin: 0;">
          <div class="form-grid" style="grid-template-columns: 1fr;">
            <div class="field">
              <label for="lead-name" style="color: var(--text-primary);">Full Name</label>
              <input id="lead-name" name="name" autocomplete="name" required placeholder="Type your name">
            </div>
            <div class="field">
              <label for="lead-phone" style="color: var(--text-primary);">Phone Number</label>
              <input id="lead-phone" name="phone" type="tel" autocomplete="tel" required placeholder="+91 99999 99999">
            </div>
          </div>
          <button class="btn btn-primary" type="submit" style="width: 100%; margin-top: 1.5rem;">Book Free Consultation</button>
          <p class="success-message" data-success-message style="color: var(--accent); font-weight: 700; margin-top: 1rem; text-align: center; display: none;">Thanks! Booking consultation call on WhatsApp...</p>
        </form>
      </div>
    </section>
  </main>
"""
        full_content = HTML_HEADER.format(title=title, description=desc, canonical_slug=slug) + body_html + HTML_FOOTER
        with open(filename, "w", encoding="utf-8") as f:
            f.write(full_content)
        print(f"Generated {filename}")

def generate_blog_page():
    filename = "blog.html"
    title = "Blog & Insights | JABZEN | Creative Marketing Freelancer"
    desc = "Expert guides, industry frameworks, and tactical blueprints on SEO, AI, Meta Ads, and Branding."
    
    body_html = """  <main id="main">
    <section class="section" style="padding: 120px 0 60px 0; background: var(--bg);">
      <div class="container" style="max-width: 1400px; width: 95%;">
        <div class="blog-layout-grid">
          
          <!-- LEFT COLUMN: Navigation & Profile -->
          <aside class="blog-left-sidebar">
            <!-- Mobile Sidebar Header -->
            <div class="mobile-sidebar-header mobile-only" style="display: none; justify-content: space-between; align-items: center; padding-bottom: 1.25rem; border-bottom: 1px solid var(--border-color); margin-bottom: 1.5rem;">
              <h3 style="font-family: var(--font-body); font-size: 1.1rem; font-weight: 700; color: var(--text-primary); margin: 0;">Blog Menu</h3>
              <button id="blog-sidebar-close" style="background: none; border: none; font-size: 1.75rem; color: var(--text-secondary); cursor: pointer; line-height: 1;">&times;</button>
            </div>

            <!-- Profile Card -->
            <div class="sidebar-profile-card">
              <img id="sidebar-user-avatar" class="sidebar-user-avatar" src="https://www.gravatar.com/avatar/?d=mp" alt="Avatar">
              <div class="sidebar-user-details">
                <h4 id="sidebar-user-name" class="sidebar-user-name">Guest User</h4>
                <a href="#" onclick="window.toggleDrawer(true); return false;" class="sidebar-user-link">View Profile</a>
              </div>
            </div>

            <!-- Sidebar Navigation Menu -->
            <div class="sidebar-menu">
              <a href="#" id="menu-home" class="menu-item active" onclick="window.selectMenuTab('home'); return false;"><i class="fa-solid fa-house"></i> Home Feed</a>
              <a href="#" id="menu-trending" class="menu-item" onclick="window.selectMenuTab('trending'); return false;"><i class="fa-solid fa-chart-line"></i> Trending</a>
              <a href="#" id="menu-myposts" class="menu-item" onclick="window.selectMenuTab('myposts'); return false;"><i class="fa-solid fa-file-invoice"></i> My Posts</a>
              <a href="#" id="menu-saved" class="menu-item" onclick="window.selectMenuTab('saved'); return false;"><i class="fa-solid fa-bookmark"></i> Saved Articles</a>
            </div>

            <!-- Categories Section -->
            <div class="sidebar-categories-section">
              <span class="sidebar-label">Categories</span>
              <div id="sidebar-categories-list" class="sidebar-categories-list">
                <!-- populated dynamically -->
              </div>
              <button class="btn btn-outline btn-create-category" onclick="window.createCategoryPrompt()" style="width:100%; border-radius:30px; font-size:0.8rem; margin-top: 1rem; border-color: var(--border-color); font-weight:700;"><i class="fa-solid fa-plus"></i> Create Category</button>
            </div>
          </aside>
          
          <!-- CENTER COLUMN: Feed & Composer -->
          <div class="blog-center-feed">
            <!-- Mobile Feed Controls -->
            <div class="mobile-feed-controls mobile-only" style="display: none; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; gap: 1rem;">
              <button class="btn btn-outline" id="blog-sidebar-toggle" style="flex: 1; justify-content: center; font-weight: 700; border-radius: 30px; font-size: 0.85rem; padding: 0.6rem 1.25rem; display: flex; align-items: center; gap: 8px;"><i class="fa-solid fa-filter"></i> Categories &amp; Feed Menu</button>
            </div>


            <!-- Main Post list feed -->
            <div id="dynamic-blogs-container"></div>
          </div>

          <!-- RIGHT COLUMN: Widgets -->
          <aside class="blog-right-sidebar">
            <!-- Trending Topics -->
            <div class="right-widget-card">
              <div class="widget-header">
                <h3 class="widget-title"><i class="fa-solid fa-fire" style="color: var(--brand-cta);"></i> Trending Topics</h3>
                <a href="#" class="widget-link">View all</a>
              </div>
              <div class="trending-topics-list">
                <div class="trending-topic-item" onclick="window.selectCategory('Marketing'); return false;">
                  <div class="topic-left">
                    <span class="topic-hashtag"># Marketing Strategy</span>
                    <i class="fa-solid fa-arrow-trend-up topic-trend-icon"></i>
                  </div>
                  <span class="topic-stats">1.2k posts</span>
                </div>
                <div class="trending-topic-item" onclick="window.selectCategory('Marketing'); return false;">
                  <div class="topic-left">
                    <span class="topic-hashtag"># Lead Generation</span>
                    <i class="fa-solid fa-arrow-trend-up topic-trend-icon"></i>
                  </div>
                  <span class="topic-stats">980 posts</span>
                </div>
                <div class="trending-topic-item" onclick="window.selectCategory('SEO'); return false;">
                  <div class="topic-left">
                    <span class="topic-hashtag"># Content Marketing</span>
                    <i class="fa-solid fa-arrow-trend-up topic-trend-icon"></i>
                  </div>
                  <span class="topic-stats">870 posts</span>
                </div>
                <div class="trending-topic-item" onclick="window.selectCategory('Branding'); return false;">
                  <div class="topic-left">
                    <span class="topic-hashtag"># Branding</span>
                    <i class="fa-solid fa-arrow-trend-up topic-trend-icon"></i>
                  </div>
                  <span class="topic-stats">650 posts</span>
                </div>
                <div class="trending-topic-item" onclick="window.selectCategory('AI & Tech'); return false;">
                  <div class="topic-left">
                    <span class="topic-hashtag"># AI in Marketing</span>
                    <i class="fa-solid fa-arrow-trend-up topic-trend-icon"></i>
                  </div>
                  <span class="topic-stats">540 posts</span>
                </div>
              </div>
            </div>

            <!-- Popular Posts -->
            <div class="right-widget-card">
              <div class="widget-header">
                <h3 class="widget-title"><i class="fa-solid fa-chart-line" style="color: var(--brand-primary);"></i> Popular Posts</h3>
                <a href="#" class="widget-link">View all</a>
              </div>
              <div class="popular-posts-list">
                <p style="color: var(--text-secondary); font-size: 0.8rem; text-align: center; margin: 10px 0;">Available Soon (Count: 0)</p>
              </div>
            </div>
          </aside>
          
        </div>
      </div>
    </section>
          
        </div>
      </div>
    </section>

    <!-- SLIDING DRAWER BACKDROP -->
    <div id="drawer-backdrop" class="drawer-backdrop" onclick="window.toggleDrawer(false)"></div>

    <!-- SLIDING EDITOR & AUTH DRAWER -->
    <div id="editor-drawer" class="editor-drawer">
      <div class="editor-drawer-header">
        <h2 id="drawer-title" class="editor-drawer-title"><i class="fa-solid fa-feather-pointed" style="color: var(--accent);"></i> Dashboard</h2>
        <button type="button" class="editor-drawer-close" onclick="window.toggleDrawer(false)">&times;</button>
      </div>

      <!-- Auth state and Dashboard Panel -->
      <div id="blog-auth-section" style="position: relative; flex-grow: 1;">
        
        <!-- GUEST VIEW: Google + Email/Password forms -->
        <div id="guest-auth-container" style="display: block;">
          <div style="display: flex; flex-direction: column; gap: 2rem;">
            
            <!-- Top panel: Social Sign-In Promo -->
            <div style="display: flex; flex-direction: column; gap: 0.75rem; border-bottom: 1px solid var(--border-color); padding-bottom: 1.5rem;">
              <p style="color: var(--text-secondary); margin: 0; font-size: 0.92rem; line-height: 1.6;">Share your strategy, marketing frameworks, and creative stories. Login instantly to write, edit, and publish your posts.</p>
              <button id="google-login-btn" class="btn btn-secondary" style="padding: 0.75rem 1.5rem; font-weight: 700; display: inline-flex; align-items: center; gap: 8px; border-radius: 30px; justify-content: center; margin-top: 0.5rem;"><i class="fa-brands fa-google"></i> Sign In with Google</button>
              <button id="facebook-login-btn" class="btn btn-secondary" style="padding: 0.75rem 1.5rem; font-weight: 700; display: inline-flex; align-items: center; gap: 8px; border-radius: 30px; justify-content: center; background: #1877f2; color: #ffffff; border-color: #1877f2;"><i class="fa-brands fa-facebook"></i> Sign In with Facebook</button>
              <button id="phone-login-toggle-btn" class="btn btn-outline" style="padding: 0.75rem 1.5rem; font-weight: 700; display: inline-flex; align-items: center; gap: 8px; border-radius: 30px; justify-content: center; border-color: var(--border-color);"><i class="fa-solid fa-mobile-screen-button"></i> Sign In with Phone OTP</button>
              
              <!-- DB Fallback Selector widget -->
              <div style="display: none !important;" id="db-mode-selector-wrap">
                <p style="font-size: 0.78rem; color: var(--text-secondary); margin: 0 0 0.5rem 0; display: flex; align-items: center; justify-content: center; gap: 6px;">
                  <i class="fa-solid fa-database" style="color: var(--accent);"></i> Connection: <strong id="db-mode-status" style="color: var(--text-primary);">Real Firebase</strong>
                </p>
                <button type="button" id="toggle-db-mode-btn" class="btn btn-outline" style="min-height: unset; padding: 0.4rem 1rem; font-size: 0.72rem; border-radius: 30px; font-weight: 700; width: 100%; border-color: var(--border-color);"><i class="fa-solid fa-rotate"></i> Switch to Mock Demo</button>
              </div>
            </div>
            
            <!-- Bottom panel: Email Sign-In / Register / Phone OTP Forms -->
            <div>
              <!-- Toggle mode header -->
              <div id="email-auth-header" style="display: flex; gap: 1rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.75rem; margin-bottom: 1.25rem;">
                <button type="button" id="auth-mode-signin" style="background: none; border: none; color: var(--accent); font-weight: 700; font-size: 1rem; cursor: pointer; padding-bottom: 4px; border-bottom: 2px solid var(--accent);">Sign In</button>
                <button type="button" id="auth-mode-signup" style="background: none; border: none; color: var(--text-secondary); font-weight: 600; font-size: 1rem; cursor: pointer; padding-bottom: 4px;">Register</button>
              </div>
              
              <!-- Email/Password Auth Form -->
              <form id="email-auth-form" style="display: flex; flex-direction: column; gap: 1rem;">
                <!-- Sign Up fields (Only visible when Register is active) -->
                <div id="signup-extra-fields" style="display: none; flex-direction: column; gap: 1rem;">
                  <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                    <label for="auth-name" style="color: var(--text-primary); font-size: 0.85rem; font-weight: 600;">Full Name *</label>
                    <input id="auth-name" placeholder="Type your name" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); color: var(--text-primary); padding: 0.65rem;">
                  </div>
                  <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                    <label for="auth-company-input" style="color: var(--text-primary); font-size: 0.85rem; font-weight: 600;">Company Name *</label>
                    <input id="auth-company-input" placeholder="e.g. Acme Corp" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); color: var(--text-primary); padding: 0.65rem;">
                  </div>
                </div>
                
                <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                  <label for="auth-email" style="color: var(--text-primary); font-size: 0.85rem; font-weight: 600;">Email Address *</label>
                  <input id="auth-email" type="email" required placeholder="name@company.com" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); color: var(--text-primary); padding: 0.65rem;">
                </div>
                <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <label for="auth-password" style="color: var(--text-primary); font-size: 0.85rem; font-weight: 600;">Password *</label>
                    <button type="button" id="forgot-password-btn" style="background: none; border: none; color: var(--accent); font-size: 0.8rem; cursor: pointer; font-weight: 600; padding: 0;">Forgot Password?</button>
                  </div>
                  <input id="auth-password" type="password" required placeholder="••••••••" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); color: var(--text-primary); padding: 0.65rem;">
                </div>
                
                <button type="submit" id="auth-submit-btn" class="btn btn-primary" style="padding: 0.65rem; font-weight: 700; width: 100%; margin-top: 0.5rem; border-radius: 30px;">Sign In</button>
                
                <!-- Mode Switch Text Link -->
                <p id="auth-mode-switch-p" style="font-size: 0.85rem; color: var(--text-secondary); text-align: center; margin-top: 0.75rem; margin-bottom: 0;">
                  Don't have an account? <a href="#" id="auth-switch-link" style="color: var(--accent); font-weight: 700; text-decoration: none;">Register Now</a>
                </p>
              </form>

              <!-- Phone OTP Auth Form -->
              <form id="phone-auth-form" style="display: none; flex-direction: column; gap: 1rem;">
                <div style="display: flex; gap: 1rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.75rem; margin-bottom: 0.25rem;">
                  <h3 style="font-size: 1.1rem; color: var(--accent); margin: 0; font-weight: 700;">Phone OTP Sign In / Register</h3>
                </div>

                <!-- Details Group (For Profile updates) -->
                <div id="phone-details-group" style="display: flex; flex-direction: column; gap: 1rem;">
                  <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                    <label for="auth-phone-name" style="color: var(--text-primary); font-size: 0.85rem; font-weight: 600;">Full Name *</label>
                    <input id="auth-phone-name" placeholder="Type your name" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); color: var(--text-primary); padding: 0.65rem;">
                  </div>
                  <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                    <label for="auth-phone-company" style="color: var(--text-primary); font-size: 0.85rem; font-weight: 600;">Company Name *</label>
                    <input id="auth-phone-company" placeholder="e.g. Acme Corp" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); color: var(--text-primary); padding: 0.65rem;">
                  </div>
                </div>
                
                <!-- Phone Input Group -->
                <div id="phone-input-group" style="display: flex; flex-direction: column; gap: 1rem;">
                  <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                    <label for="auth-phone" style="color: var(--text-primary); font-size: 0.85rem; font-weight: 600;">Phone Number (with country code, e.g., +91XXXXXXXXXX) *</label>
                    <input id="auth-phone" type="tel" required placeholder="+91 8840863659" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); color: var(--text-primary); padding: 0.65rem;">
                  </div>
                  <!-- Recaptcha Container -->
                  <div id="recaptcha-container" style="margin: 0.25rem 0;"></div>
                  <button type="button" id="send-otp-btn" class="btn btn-primary" style="padding: 0.65rem; font-weight: 700; width: 100%; border-radius: 30px;">Send Verification SMS</button>
                </div>

                <!-- OTP Code Input Group -->
                <div id="otp-input-group" style="display: none; flex-direction: column; gap: 1rem;">
                  <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                    <label for="auth-otp" style="color: var(--text-primary); font-size: 0.85rem; font-weight: 600;">6-Digit Verification Code *</label>
                    <input id="auth-otp" type="text" placeholder="123456" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); color: var(--text-primary); padding: 0.65rem; text-align: center; letter-spacing: 0.4rem; font-size: 1.25rem; font-weight: 700;">
                  </div>
                  <button type="submit" id="verify-otp-btn" class="btn btn-primary" style="padding: 0.65rem; font-weight: 700; width: 100%; border-radius: 30px;">Verify & Sign In</button>
                </div>

                <p style="font-size: 0.85rem; color: var(--text-secondary); text-align: center; margin-top: 0.5rem; margin-bottom: 0;">
                  Use another method? <a href="#" id="phone-switch-to-email-link" style="color: var(--accent); font-weight: 700; text-decoration: none;">Use Email/Password</a>
                </p>
              </form>
            </div>
            
          </div>
        </div>
        
        <!-- LOGGED-IN AUTHOR VIEW: Dashboard Tabs -->
        <div id="user-dashboard-container" style="display: none;">
          <!-- Premium Creator Profile Card (Drawer Style) -->
          <div class="creator-profile-card" style="grid-template-columns: 1fr; gap: 1.5rem; padding: 1.5rem; margin-bottom: 1.5rem;">
            <div class="profile-avatar-wrap" style="flex-direction: row; text-align: left; gap: 1rem; align-items: center; width: 100%;">
              <img id="dash-avatar" src="https://www.gravatar.com/avatar/?d=mp" class="profile-avatar-img" style="width: 70px; height: 70px; border-width: 2px;" alt="">
              <div>
                <h3 id="dash-name" style="margin: 0; font-size: 1.3rem; color: var(--text-primary); font-weight: 700; line-height: 1.2;">Author Name</h3>
                <span class="profile-badge" style="margin-top: 4px; font-size: 0.65rem;">Creative Partner</span>
              </div>
            </div>
            <div class="profile-details-wrap" style="gap: 1rem; width: 100%;">
              <div>
                <p id="dash-meta" style="color: var(--brand-primary); font-weight: 600; font-size: 0.85rem; margin: 0 0 0.5rem 0;">Company Name &bull; Email</p>
                <p id="dash-bio" style="color: var(--text-secondary); font-size: 0.85rem; line-height: 1.5; margin: 0; font-style: italic;">Creative storyteller publishing updates, poetry, and insights on the Jabzen platform.</p>
              </div>
              
              <!-- Stats grid -->
              <div class="profile-stats-grid" style="grid-template-columns: repeat(3, 1fr); gap: 0.5rem;">
                <div class="profile-stat-badge" style="padding: 0.5rem 0.25rem;">
                  <div id="stat-posts-count" class="profile-stat-val" style="font-size: 1.3rem;">0</div>
                  <div class="profile-stat-label" style="font-size: 0.6rem;">Total Posts</div>
                </div>
                <div class="profile-stat-badge" style="padding: 0.5rem 0.25rem;">
                  <div id="stat-likes-count" class="profile-stat-val" style="font-size: 1.3rem;">0</div>
                  <div class="profile-stat-label" style="font-size: 0.6rem;">Likes Received</div>
                </div>
                <div class="profile-stat-badge" style="padding: 0.5rem 0.25rem;">
                  <div class="profile-stat-val" style="font-size: 1.3rem;">Weekly</div>
                  <div class="profile-stat-label" style="font-size: 0.6rem;">Trending Active</div>
                </div>
              </div>

              <div style="display: flex; gap: 0.5rem; margin-top: 0.5rem; width: 100%;">
                <button type="button" id="edit-bio-toggle-btn" class="btn btn-outline" style="flex: 1; padding: 0.4rem 1rem; font-size: 0.8rem; min-height: unset; border-radius: 30px; font-weight: 700; border-color: var(--border-color);"><i class="fa-solid fa-user-pen"></i> Edit Profile</button>
                <button id="dashboard-logout-btn" class="btn btn-outline" style="flex: 1; padding: 0.4rem 1rem; font-size: 0.8rem; min-height: unset; border-radius: 30px; font-weight: 700; color: #ff4d4d; border-color: rgba(255, 77, 77, 0.2);">Sign Out</button>
              </div>
            </div>
          </div>

          <!-- Profile Info Editor (Initially Collapsed) -->
          <div id="edit-profile-fields-wrap" style="display: none; margin-bottom: 1.5rem;">
            <form id="edit-profile-form" style="max-width: 100%; padding: 1.5rem; background: #ffffff; border: 1px solid var(--border-color); border-radius: var(--radius-soft);">
              <h3 style="font-size: 1rem; font-weight: 700; margin-bottom: 1rem; color: var(--text-primary);">Update Your Profile Info</h3>
              <div class="edit-profile-fields" style="grid-template-columns: 1fr; padding: 0; background: none; border: none;">
                <div class="field" style="margin: 0; display: flex; flex-direction: column; gap: 0.4rem;">
                  <label for="edit-profile-name" style="font-weight: 600; font-size: 0.82rem; color: var(--text-primary);">Display Name</label>
                  <input id="edit-profile-name" placeholder="Name" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); padding: 0.55rem; font-size: 0.85rem;">
                </div>
                <div class="field" style="margin: 1rem 0 0 0; display: flex; flex-direction: column; gap: 0.4rem;">
                  <label for="edit-profile-company" style="font-weight: 600; font-size: 0.82rem; color: var(--text-primary);">Company / Role</label>
                  <input id="edit-profile-company" placeholder="e.g. Writer / Independent" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); padding: 0.55rem; font-size: 0.85rem;">
                </div>
              </div>
              <div class="field" style="margin-top: 1rem; display: flex; flex-direction: column; gap: 0.4rem;">
                <label for="edit-profile-bio" style="font-weight: 600; font-size: 0.82rem; color: var(--text-primary);">Short Bio</label>
                <textarea id="edit-profile-bio" placeholder="Write a short description..." rows="2" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); padding: 0.55rem; font-size: 0.85rem; font-family: inherit; resize: vertical;"></textarea>
              </div>
              <div class="field" style="margin-top: 1rem; display: flex; flex-direction: column; gap: 0.4rem;">
                <label for="edit-profile-interests" style="font-weight: 600; font-size: 0.82rem; color: var(--text-primary);">Interests / Keywords (comma separated, e.g. SEO, Poetry, AI)</label>
                <input id="edit-profile-interests" placeholder="SEO, Poetry, AI" style="width: 100%; border-radius: var(--radius-soft); background: var(--soft); border: 1px solid var(--border-color); padding: 0.55rem; font-size: 0.85rem;">
              </div>
              <div style="display: flex; gap: 1rem; margin-top: 1.25rem;">
                <button type="submit" class="btn btn-primary" style="padding: 0.45rem 1.25rem; border-radius: 30px; font-size: 0.8rem; font-weight: 700;">Save Details</button>
                <button type="button" id="edit-profile-cancel-btn" class="btn btn-outline" style="padding: 0.45rem 1.25rem; border-radius: 30px; font-size: 0.8rem; font-weight: 700;">Cancel</button>
              </div>
            </form>
          </div>
          
          <!-- Dashboard Navigation Tabs -->
          <div style="display: flex; gap: 0.5rem; margin-bottom: 1.5rem;">
            <button id="tab-btn-write" class="btn btn-primary" style="flex: 1; padding: 0.45rem 1.25rem; font-size: 0.85rem; min-height: unset; border-radius: 30px; font-weight: 700;"><i class="fa-solid fa-pen-to-square"></i> Write Post</button>
            <button id="tab-btn-manage" class="btn btn-secondary" style="flex: 1; padding: 0.45rem 1.25rem; font-size: 0.85rem; min-height: unset; border-radius: 30px; font-weight: 700; background: var(--soft); border-color: var(--line); color: var(--text-secondary);"><i class="fa-solid fa-list"></i> My Posts (<span id="my-posts-count">0</span>)</button>
          </div>
          
          <!-- Tab Contents -->
          <div>
            
            <!-- Tab 1: Write Blog Form -->
            <div id="tab-content-write" style="display: block; height: calc(100vh - 120px);">
              <iframe id="editor-iframe" src="about:blank" style="width: 100%; height: 100%; border: none; border-radius: var(--radius-soft); background: var(--bg-secondary);"></iframe>
            </div>
            
            <!-- Tab 2: Manage My Blogs List -->
            <div id="tab-content-manage" style="display: none;">
              <h3 style="font-size: 1.1rem; color: var(--text-primary); margin: 0 0 1rem 0; font-weight: 700;">Manage Your Published Posts</h3>
              
              <div style="overflow-x: auto; width: 100%; border-radius: var(--radius-soft); border: 1px solid var(--border-color);">
                <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.85rem;">
                  <thead>
                    <tr style="background: var(--soft); border-bottom: 1px solid var(--border-color); color: var(--text-primary);">
                      <th style="padding: 0.75rem 1rem; font-weight: 700;">Title</th>
                      <th style="padding: 0.75rem 1rem; font-weight: 700;">Category</th>
                      <th style="padding: 0.75rem 1rem; font-weight: 700; text-align: center;">Actions</th>
                    </tr>
                  </thead>
                  <tbody id="my-blogs-table-body" style="color: var(--text-secondary);">
                    <tr>
                      <td colspan="3" style="padding: 1.5rem; text-align: center; color: var(--text-secondary);">No posts published yet.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            
          </div>
      </div>
    </div>

    <!-- CHAT DRAWER BACKDROP -->
    <div id="chat-drawer-backdrop" class="chat-drawer-backdrop" onclick="window.toggleChatDrawer(false)"></div>

    <!-- LEFT SIDE CHAT DRAWER -->
    <div id="chat-drawer" class="chat-drawer">
      <div class="chat-drawer-header">
        <h3 class="chat-drawer-title"><i class="fa-solid fa-comments" style="color: var(--brand-primary);"></i> Messages</h3>
        <button type="button" class="chat-drawer-close" onclick="window.toggleChatDrawer(false)">&times;</button>
      </div>
      <div class="chat-drawer-body">
        <!-- View 1: List of Active Chat Rooms -->
        <div id="chat-rooms-view" class="chat-rooms-view">
          <p style="text-align: center; color: var(--text-secondary); font-size: 0.88rem; margin: 2rem 0;">No active conversations yet.</p>
        </div>
        
        <!-- View 2: Active Chat Conversation Feed -->
        <div id="chat-conversation-view" class="chat-conversation-view">
          <div class="chat-conversation-header">
            <button id="chat-back-btn" class="btn btn-outline" style="min-height: unset; padding: 0.35rem 0.75rem; font-size: 0.75rem; border-radius: 30px;" type="button">
              <i class="fa-solid fa-arrow-left"></i> Rooms
            </button>
            <div id="chat-recipient-avatar-wrap">
              <img id="chat-recipient-avatar" class="chat-room-avatar" src="https://www.gravatar.com/avatar/?d=mp" alt="">
            </div>
            <span id="chat-recipient-name" class="chat-conversation-title">Recipient Name</span>
          </div>
          <div id="chat-messages-feed" class="chat-messages-feed">
            <!-- Messages render here -->
          </div>
          <form id="chat-input-form" class="chat-input-area">
            <input id="chat-message-input" autocomplete="off" class="chat-input-field" placeholder="Type a message...">
            <button type="submit" class="chat-send-btn" aria-label="Send message">
              <i class="fa-solid fa-paper-plane"></i>
            </button>
          </form>
        </div>
      </div>
    </div>

    <!-- 4-STEP LOGOUT CONFIRMATION MODAL -->
    <div id="logout-modal-backdrop" class="logout-modal-backdrop">
      <div class="logout-modal-card">
        <!-- Step Progress Indicator -->
        <div class="logout-step-indicator">
          <div class="logout-step-progress-line">
            <div id="logout-progress-fill" class="logout-step-progress-fill"></div>
          </div>
          <div class="logout-step-dot active" data-step="1">1</div>
          <div class="logout-step-dot" data-step="2">2</div>
          <div class="logout-step-dot" data-step="3">3</div>
          <div class="logout-step-dot" data-step="4">4</div>
        </div>

        <!-- Step Content Wizard -->
        <div id="logout-step-content" class="logout-step-content">
          <!-- Dynamically populated in script.js -->
        </div>

        <!-- Actions -->
        <div class="logout-modal-actions">
          <button id="logout-cancel-btn" class="btn btn-outline" style="border-radius: 30px; font-weight: 700; flex: 1;" type="button">Cancel</button>
          <button id="logout-next-btn" class="btn btn-primary" style="border-radius: 30px; font-weight: 700; flex: 1;" type="button">Next Step</button>
        </div>
      </div>
    </div>

    <!-- PROFILE VIEW MODAL -->
    <div id="profile-modal-backdrop" class="profile-modal-backdrop" onclick="window.closeProfileModal()" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(8px); z-index: 2000; align-items: center; justify-content: center; padding: 1rem; box-sizing: border-box;">
      <div class="profile-modal-card" onclick="event.stopPropagation()" style="background: var(--bg-secondary); border: 1px solid var(--border-color); width: 440px; max-width: 100%; border-radius: 16px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5); overflow: hidden; display: flex; flex-direction: column; position: relative;">
        <!-- Close Button -->
        <button class="profile-modal-close" onclick="window.closeProfileModal()" style="position: absolute; top: 1.25rem; right: 1.25rem; background: none; border: none; font-size: 1.5rem; color: var(--text-secondary); cursor: pointer; line-height: 1; transition: var(--transition-smooth); width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 50%;" onmouseover="this.style.background='var(--soft)'" onmouseout="this.style.background='none'">&times;</button>
        
        <!-- Header background / design -->
        <div style="height: 100px; background: linear-gradient(135deg, var(--brand-primary) 0%, #121212 100%); opacity: 0.85;"></div>
        
        <!-- User Info Card content -->
        <div style="padding: 0 2rem 2rem 2rem; margin-top: -50px; text-align: center; display: flex; flex-direction: column; align-items: center;">
          <img id="profile-modal-avatar" src="https://www.gravatar.com/avatar/?d=mp" alt="Avatar" style="width: 100px; height: 100px; border-radius: 50%; border: 4px solid var(--bg-secondary); background: var(--bg-secondary); object-fit: cover; box-shadow: 0 10px 20px rgba(0,0,0,0.3); margin-bottom: 1rem;">
          
          <h3 id="profile-modal-name" style="font-family: var(--font-heading); font-size: 1.6rem; color: var(--text-primary); font-weight: 700; margin: 0 0 0.25rem 0;">Creator Name</h3>
          <p id="profile-modal-email" style="font-size: 0.85rem; color: var(--text-secondary); margin: 0 0 1.25rem 0; font-family: var(--font-body); font-weight: 500; word-break: break-all; opacity: 0.8;"></p>
          
          <div id="profile-modal-bio-container" style="border-top: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); padding: 1.25rem 0; width: 100%; margin-bottom: 1.5rem; text-align: left;">
            <span style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 1px; color: var(--text-secondary); display: block; margin-bottom: 0.35rem; font-weight: 700;">Bio &amp; Interests</span>
            <div id="profile-modal-bio" style="font-size: 0.95rem; color: var(--text-primary); line-height: 1.5; font-style: italic;">No bio written.</div>
          </div>
          
          <!-- Actions Container -->
          <div id="profile-modal-actions" style="width: 100%;">
            <!-- Loaded dynamically in script.js -->
          </div>
        </div>
      </div>
    </div>
  </main>
"""
    full_content = HTML_HEADER.format(title=title, description=desc, canonical_slug="blog") + body_html + BLOG_HTML_FOOTER
    with open(filename, "w", encoding="utf-8") as f:
        f.write(full_content)
    print("Generated blog.html")

def generate_contact_page():
    filename = "contact.html"
    title = "Contact | JABZEN | Creative Marketing Freelancer"
    desc = "Schedule a free consultation call with JABZEN to design your branding, ad creative, and search systems."
    
    body_html = """  <main id="main">
    <section class="page-hero">
      <div class="container">
        <h1>Let's Work Together to Scale Your Brand Authority, Optimize Paid Ads, and Dominate Organic Search Rankings</h1>
        <p class="lead" style="text-align: left; margin-top: 1.5rem; max-width: 800px; color: var(--text-secondary);">Schedule a free consultation call to discuss your search presence, Google/Meta Ads, or creative video production strategy.</p>
      </div>
    </section>

    <section class="section">
      <div class="container split">
        <div>
          <p class="eyebrow">Get In Touch</p>
          <h2>Direct Communication Channels For Rapid Scaling And Project Onboarding</h2>
          <p class="lead" style="text-align: left; margin-top: 1rem; color: var(--text-secondary);">We serve global clients with high-velocity marketing pipelines. Reach out via WhatsApp or submit the form for replies.</p>
          <div style="margin-top: 2rem; display: flex; flex-direction: column; gap: 1rem; color: var(--text-primary);">
            <div><strong><i class="fa-solid fa-phone" style="color: var(--accent); margin-right: 8px;"></i> Phone / WhatsApp:</strong> <a href="https://wa.me/918840863659" style="color: var(--accent); font-weight: 700;">+91 8840863659</a></div>
            <div><strong><i class="fa-solid fa-envelope" style="color: var(--accent); margin-right: 8px;"></i> Email:</strong> info@jabzen.com</div>
            <div><strong><i class="fa-solid fa-location-dot" style="color: var(--accent); margin-right: 8px;"></i> Location:</strong> India (Global Delivery)</div>
          </div>
        </div>
        <form class="form-wrap" data-lead-form>
          <div class="form-grid" style="grid-template-columns: 1fr;">
            <div class="field">
              <label for="lead-name">Full Name</label>
              <input id="lead-name" name="name" autocomplete="name" required placeholder="Type your name">
            </div>
            <div class="field">
              <label for="lead-phone">Phone Number</label>
              <input id="lead-phone" name="phone" type="tel" autocomplete="tel" required placeholder="+91 99999 99999">
            </div>
          </div>
          <button class="btn btn-primary" type="submit" style="width: 100%; margin-top: 1.5rem;">Book Free Consultation</button>
          <p class="success-message" data-success-message style="color: var(--accent); font-weight: 700; margin-top: 1rem; text-align: center; display: none;">Thanks! Booking consultation call on WhatsApp...</p>
        </form>
      </div>
    </section>
  </main>
"""
    full_content = HTML_HEADER.format(title=title, description=desc, canonical_slug="contact") + body_html + HTML_FOOTER
    with open(filename, "w", encoding="utf-8") as f:
        f.write(full_content)
    print("Generated contact.html")

def generate_about_page():
    filename = "about.html"
    title = "My Story & Jabzen | Abhishek Pratap Singh"
    desc = "The honest story of Abhishek Pratap Singh, founder of Jabzen. How a college conversation in Lucknow survived detours, anxiety, and quiet failures to become a creative storytelling company."
    
    body_html = """  <main id="main">
    <!-- Hero Section / Personal Letter Intro -->
    <section class="about-story-hero" aria-labelledby="about-hero-title">
      <div class="container about-hero-grid">
        <div class="about-hero-copy reveal">
          <span class="eyebrow">The Founder's Story</span>
          <h1 id="about-hero-title">It started with a conversation between friends in Lucknow, back in 2012.</h1>
          <p class="letter-intro">Hello. I'm Abhishek Pratap Singh. Jabzen isn't a massive corporate marketing agency, and it didn't start with a high-tech business roadmap. This is just the honest story of how a college dream survived years of detours, quiet failures, and starting over.</p>
        </div>
        <div class="reveal" style="display: flex; flex-direction: column; gap: 1.5rem;">
          <div class="about-hero-image-wrap">
            <img src="assets/founder.png" alt="Abhishek Pratap Singh, Founder of JABZEN" fetchpriority="high">
          </div>
          <div class="handwritten-quote-card">
            &ldquo;Jabzen is not the story of someone who had everything figured out. It is the story of someone who kept moving, even when he didn't.&rdquo;
          </div>
        </div>
      </div>
    </section>

    <!-- The Personal Letter Section -->
    <section class="personal-letter-section secondary-bg">
      <div class="container letter-container reveal">
        <div class="letter-body">
          <p>Dear Friend,</p>
          
          <p>If I look back, the roots of Jabzen go back to the years between 2012 and 2015, during my college days at Shri Ramswaroop in Lucknow. Back then, there were three of us—three close friends, including myself—who would sit together and talk for hours about doing something of our own. We dreamed of building a creative space, designing, writing, and creating something that truly mattered. We didn't have a corporate roadmap or a business plan; we just had a shared enthusiasm. That conversation was the seed.</p>
          
          <p>The monogram logo we use today carries that memory. It is based on a picture taken with my two friends during those college days at Shri Ramswaroop. I designed the logo as a tribute to the three of us and those early dreams. Even though life took us in different directions and our paths evolved, the spirit of those conversations never left me. The logo is still there to remind me of where I started, and to keep that shared dream alive.</p>
          
          <p>After college, things got complicated. The dreams we had in college didn't match the reality of bills, jobs, and career detours. I went through years of uncertainty. I failed multiple times—not the kind of big, dramatic failures you read about in startup blogs, but the quiet, frustrating kind. Projects that quietly fizzled out, clients that walked away, and ideas that never got off the ground. The kind of setbacks many people experience but rarely talk about openly.</p>
          
          <p>There were months of feeling completely lost, struggling with anxiety, and wondering if I was just wasting my time. I lost my confidence more times than I care to admit. But through all those phases—the jobs I didn't want and the times I felt like giving up—the idea of Jabzen stayed in the back of my mind. It didn't shout for attention. It was just always there, refusing to go away.</p>
          
          <div class="letter-signature">
            <span>Sincerely,</span>
            <span class="handwritten-signature">Abhishek Pratap Singh</span>
            <span class="role">Founder, Jabzen &bull; Lucknow, India</span>
            <a href="https://www.linkedin.com/in/abhishek-pratap-singh-46549221b/" target="_blank" rel="noopener" style="font-size: 0.82rem; color: var(--brand-primary); text-decoration: none; display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; font-family: var(--font-body); font-weight: 600;">
              <i class="fa-brands fa-linkedin"></i> Connect on LinkedIn
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- Timeline of The Long Road -->
    <section class="section" aria-labelledby="timeline-heading">
      <div class="container" style="max-width: 900px;">
        <div class="services-intro reveal" style="text-align: center; margin: 0 auto 3rem;">
          <span class="eyebrow">The Timeline</span>
          <h2 id="timeline-heading">A few milestones and failures along the way</h2>
          <p style="color: var(--text-secondary); margin-top: 1rem;">Setbacks are the quieter parts of the journey that forge resilience.</p>
        </div>
        
        <div class="timeline-container reveal">
          <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div class="timeline-year">2012 &ndash; 2015</div>
            <div class="timeline-title">Lucknow College Days</div>
            <div class="timeline-desc">Conversations with friends at Shri Ramswaroop, Lucknow, talking about starting something of our own. The monogram logo was created in memory of that time and that picture.</div>
          </div>
          
          <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div class="timeline-year">2016 &ndash; 2020</div>
            <div class="timeline-title">The Detours &amp; Real Life</div>
            <div class="timeline-desc">Trying different jobs, facing career setbacks, and learning how hard it is to build something from scratch. Quiet failures where plans simply didn't work out.</div>
          </div>
          
          <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div class="timeline-year">2021 &ndash; 2024</div>
            <div class="timeline-title">Quiet Struggles &amp; Persistence</div>
            <div class="timeline-desc">Dealing with anxiety, doubts, and quiet failures. The project remains alive, waiting in the background as a constant spark of hope.</div>
          </div>
          
          <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div class="timeline-year">2025 &ndash; Present</div>
            <div class="timeline-title">Building Jabzen</div>
            <div class="timeline-desc">Finally bringing the dream into the real world as a creative marketing and storytelling partner, helping other brands tell their stories honestly.</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Core Belief Section -->
    <section class="section secondary-bg" aria-labelledby="belief-heading" style="padding: 6rem 2rem;">
      <div class="container reveal" style="text-align: center; max-width: 800px;">
        <span class="eyebrow" id="belief-heading">Our Core Belief</span>
        <blockquote style="font-family: var(--font-heading); font-style: italic; font-size: clamp(1.8rem, 3.5vw, 2.6rem); color: var(--text-primary); line-height: 1.35; margin-bottom: 2rem;">
          &ldquo;Human beings connect through stories. Before technology, before algorithms, and before marketing, there were stories. Stories help us understand ourselves, understand each other, and help ideas survive.&rdquo;
        </blockquote>
      </div>
    </section>

    <!-- What We Do Today -->
    <section class="section" aria-labelledby="today-heading">
      <div class="container">
        <div class="philosophy-split reveal">
          <div class="philosophy-left">
            <span class="eyebrow">Complete Digital Services</span>
            <h2 id="today-heading" style="font-size: clamp(2rem, 4vw, 3rem);">What I Do For My Partners</h2>
          </div>
          <div class="philosophy-right">
            <p style="font-size: 1.1rem; margin-bottom: 1.5rem; color: var(--text-primary);">Instead of managing multiple unresponsive freelancers or dealing with slow agency chains, you can rely on one trusted partner for your digital presence. Here is what I execute personally:</p>
            <ul style="column-count: 2; column-gap: 2rem; list-style-type: '✔ '; padding-left: 1.5rem; line-height: 1.8;">
              <li>SEO Content &amp; Blog Writing</li>
              <li>AI-Optimized Content</li>
              <li>Social Media Creation</li>
              <li>Instagram &amp; Facebook Management</li>
              <li>YouTube Channel Management</li>
              <li>Video Editing (Long &amp; Shorts/Reels)</li>
              <li>Thumbnail Design &amp; Graphics</li>
              <li>WordPress Development</li>
              <li>Landing Page Design</li>
              <li>Search Optimization (SEO, AEO, GEO)</li>
              <li>Personal Brand Support</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- Why Choose JABZEN -->
    <section class="section secondary-bg" aria-labelledby="why-heading">
      <div class="container">
        <div class="services-intro reveal" style="max-width: 700px; margin-bottom: 3rem;">
          <span class="eyebrow">Why Choose JABZEN</span>
          <h2 id="why-heading" style="font-size: clamp(2rem, 4vw, 3rem);">Direct, Quality-First Execution</h2>
          <p style="color: var(--text-secondary); margin-top: 1rem;">No junior interns, no templates, no agency markups. Just solid work delivered on time.</p>
        </div>
        
        <div class="about-grid-3 reveal">
          <div class="grid-card">
            <h3 class="grid-card-title">1-on-1 Communication</h3>
            <p class="grid-card-desc">Work directly with the founder. Get fast replies on WhatsApp or Slack without account managers slowing things down.</p>
          </div>
          <div class="grid-card">
            <h3 class="grid-card-title">Complete Digital Roof</h3>
            <p class="grid-card-desc">From coding a responsive WordPress landing page to writing SEO posts and editing video Reels all handled by one person.</p>
          </div>
          <div class="grid-card">
            <h3 class="grid-card-title">Transparent &amp; Flexible</h3>
            <p class="grid-card-desc">Affordable freelance pricing, transparent workflow, timely deliveries, and zero complex agency retainers.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Gratitude & Note of Thanks -->
    <section class="section" aria-labelledby="gratitude-heading">
      <div class="container">
        <div class="gratitude-box reveal">
          <span class="eyebrow" id="gratitude-heading">No Journey Is Built Alone</span>
          <h3>A Note of Gratitude</h3>
          <p>I don't believe in the myth of the 'self-made' person. I didn't get here alone. Every single step forward was possible because someone gave me a chance, offered advice, or simply stood by me. I am deeply grateful to my family, my college friends, my mentors, and the clients who trusted me when things were just starting.</p>
          <p>I also acknowledge my deep gratitude toward God—not in a preachy way, but with a quiet sense of humility. Many things happened through grace, timing, and support beyond personal effort alone. Hard work matters, but many blessings cannot be earned alone.</p>
        </div>
      </div>
    </section>

    <!-- Final Reflection Section -->
    <section class="section secondary-bg" style="border-top: 1px solid var(--border-color); padding: 8rem 2rem;">
      <div class="container reveal" style="text-align: center; max-width: 800px;">
        <span class="eyebrow">Final Reflection</span>
        <blockquote style="font-family: var(--font-heading); font-size: clamp(1.4rem, 2.5vw, 2rem); line-height: 1.5; color: var(--text-primary); margin-bottom: 3rem;">
          &ldquo;Jabzen is not the story of someone who had everything figured out. It is the story of someone who kept moving, even when he didn't. A dream that began in a college conversation survived years of uncertainty and eventually found its way back into the real world. This is only the beginning. And for everyone who has been part of the journey &mdash; family, friends, mentors, supporters, and God &mdash; thank you.&rdquo;
        </blockquote>
      </div>
    </section>
  </main>
"""
    full_content = HTML_HEADER.format(title=title, description=desc, canonical_slug="about") + body_html + HTML_FOOTER
    with open(filename, "w", encoding="utf-8") as f:
        f.write(full_content)
    print("Generated about.html")

def minify_css(src, dest):
    import re
    if not os.path.exists(src):
        return
    with open(src, "r", encoding="utf-8") as f:
        content = f.read()
    # Remove comments
    content = re.sub(r'/\*.*?\*/', '', content, flags=re.DOTALL)
    # Remove spaces around selectors and symbols
    content = re.sub(r'\s*([:;{},])\s*', r'\1', content)
    # Remove unnecessary spaces
    content = re.sub(r'\s+', ' ', content)
    with open(dest, "w", encoding="utf-8") as f:
        f.write(content.strip())
    print(f"Minified {src} to {dest}")

def minify_js(src, dest):
    import re
    if not os.path.exists(src):
        return
    with open(src, "r", encoding="utf-8") as f:
        content = f.read()
    # Safely write src content to dest without destroying Automatic Semicolon Insertion (ASI)
    with open(dest, "w", encoding="utf-8") as f:
        f.write(content)
    print(f"Synced {src} to {dest}")

def generate_sitemap():
    from datetime import datetime
    today = datetime.today().strftime('%Y-%m-%d')
    urls = [
        ("", "1.0", "daily"),
        ("search-marketing", "0.9", "weekly"),
        ("performance-marketing", "0.9", "weekly"),
        ("creative-services", "0.9", "weekly"),
        ("ai-solutions", "0.9", "weekly"),
        ("hire-marketing-freelancers", "0.9", "weekly"),
        ("about", "0.8", "weekly"),
        ("blog", "0.8", "weekly"),
        ("contact", "0.8", "monthly"),
        ("sitemap", "0.5", "monthly")
    ]
    
    xml = ['<?xml version="1.0" encoding="UTF-8"?>']
    xml.append('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    
    for url, priority, changefreq in urls:
        loc = f"https://jabzen.com/{url}"
        xml.append('  <url>')
        xml.append(f'    <loc>{loc}</loc>')
        xml.append(f'    <lastmod>{today}</lastmod>')
        xml.append(f'    <changefreq>{changefreq}</changefreq>')
        xml.append(f'    <priority>{priority}</priority>')
        xml.append('  </url>')
        
    xml.append('</urlset>')
    
    with open("sitemap.xml", "w", encoding="utf-8") as f:
        f.write("\n".join(xml) + "\n")
    print("Generated sitemap.xml")

def generate_sitemap_page():
    filename = "sitemap.html"
    title = "Sitemap & Website Directory | JABZEN | Creative Marketing Freelancer"
    desc = "A complete structural overview and index directory of the JABZEN website, luxury deliverables, and creator insights platform."
    
    body_html = """  <main id="main">
    <section class="page-hero" style="padding: 120px 0 40px; text-align: center; background: var(--bg);">
      <div class="container" style="max-width: 900px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1rem; padding: 0 1.5rem;">
        <span class="eyebrow" style="font-size: 0.82rem; letter-spacing: 0.15em; font-weight: 900; color: var(--accent);">Directory Index</span>
        <h1 style="line-height: 1.15; font-size: clamp(2.2rem, 5.5vw, 3.8rem); font-weight: 800; font-family: Poppins, sans-serif; color: var(--text-primary); margin: 0;">Sitemap</h1>
        <p class="lead" style="color: var(--text-secondary); max-width: 600px; margin: 0 auto; line-height: 1.6; text-align: center; font-size: 1.05rem;">A complete structural overview and directory index of the JABZEN website, growth deliverables, and creator insights platform.</p>
      </div>
    </section>

    <section class="section" style="padding: 40px 0 80px;">
      <div class="container" style="max-width: 1200px; margin: 0 auto; padding: 0 1.5rem;">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 2rem;">
          
          <!-- Category 1: Main Platform Pages -->
          <div class="card" style="padding: 2.5rem; text-align: left; background: var(--card-bg); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow);">
            <h3 style="font-size: 1.3rem; font-weight: 700; color: var(--accent); margin-top: 0; margin-bottom: 1.5rem; display: flex; align-items: center; gap: 10px;">
              <i class="fa-solid fa-compass"></i> Core Navigation
            </h3>
            <ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 1.5rem;">
              <li>
                <a href="./" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Home (Marketing)</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Strategic client onboarding, premium case studies, testimonials, and FAQs.</p>
              </li>
              <li>
                <a href="about" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">About (My Story)</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">The personal letter, early Lucknow college memories, timeline, and company philosophy.</p>
              </li>
              <li>
                <a href="contact" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Contact (Strategy Booking)</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Lead capture consult bookings and direct WhatsApp communication links.</p>
              </li>
            </ul>
          </div>

          <!-- Category 2: Premium Services -->
          <div class="card" style="padding: 2.5rem; text-align: left; background: var(--card-bg); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow);">
            <h3 style="font-size: 1.3rem; font-weight: 700; color: var(--accent); margin-top: 0; margin-bottom: 1.5rem; display: flex; align-items: center; gap: 10px;">
              <i class="fa-solid fa-cubes"></i> Growth Services
            </h3>
            <ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 1.5rem;">
              <li>
                <a href="search-marketing" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Search Marketing (SEO)</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Technical SEO, Answer Engine (AEO) and Generative Search (GEO) optimization.</p>
              </li>
              <li>
                <a href="performance-marketing" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Performance Ads</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">High-converting ad funnels, Meta Ads, and dynamic pixel flows.</p>
              </li>
              <li>
                <a href="creative-services" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Creative Production</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Video editing, Reels, brand monographs, and typography guidelines.</p>
              </li>
              <li>
                <a href="ai-solutions" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">AI Marketing Solutions</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Virtual guide presenters, voice cloning, and workflow automations.</p>
              </li>
              <li>
                <a href="hire-marketing-freelancers" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Hire Digital Marketing Freelancers</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Access elite independent specialists in India for SEO, Ads, content, and web development.</p>
              </li>
            </ul>
          </div>

          <!-- Category 3: Insights & Platform -->
          <div class="card" style="padding: 2.5rem; text-align: left; background: var(--card-bg); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow);">
            <h3 style="font-size: 1.3rem; font-weight: 700; color: var(--accent); margin-top: 0; margin-bottom: 1.5rem; display: flex; align-items: center; gap: 10px;">
              <i class="fa-solid fa-feather-pointed"></i> Creator Insights
            </h3>
            <ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 1.5rem;">
              <li>
                <a href="blog" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Creator Feed (Blog)</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Public feed of marketing updates, story articles, and creative poetry drafts.</p>
              </li>
              <li>
                <a href="blog#write" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Write Article (Dashboard)</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Publisher tab, settings options, privacy/visibility settings, and edit actions.</p>
              </li>
              <li>
                <a href="blog#messages" style="font-weight: 700; color: var(--text-primary); text-decoration: none; font-size: 1rem; display: inline-block; margin-bottom: 0.25rem;">Peer Messenger (Chat)</a>
                <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4;">Direct messaging capabilities to chat with other creator authors inline.</p>
              </li>
            </ul>
          </div>

        </div>
      </div>
    </section>
  </main>
"""
    full_content = HTML_HEADER.format(title=title, description=desc, canonical_slug="sitemap") + body_html + HTML_FOOTER
    with open(filename, "w", encoding="utf-8") as f:
        f.write(full_content)
    print("Generated sitemap.html")

def main():
    generate_service_pages()
    generate_blog_page()
    generate_contact_page()
    generate_about_page()
    generate_sitemap_page()
    generate_sitemap()
    minify_css("styles.css", "styles.min.css")
    minify_js("script.js", "script.min.js")
    minify_js("main.js", "main.min.js")
    
    # DevOps Cache-Busting Sweep: Inject dynamic version timestamp into all HTML files
    html_files = [
        "index.html", "search-marketing.html", "performance-marketing.html",
        "creative-services.html", "ai-solutions.html", "about.html",
        "contact.html", "sitemap.html", "blog.html", "read-blog.html",
        "hire-marketing-freelancers.html"
    ]
    for html_file in html_files:
        if os.path.exists(html_file):
            try:
                with open(html_file, "r", encoding="utf-8") as f:
                    content = f.read()
                updated = apply_cache_busting(content)
                with open(html_file, "w", encoding="utf-8") as f:
                    f.write(updated)
                print(f"Cache-busted assets in {html_file} (v={BUILD_VERSION})")
            except Exception as e:
                print(f"Cache busting failed for {html_file}: {e}")

    # Cleanup obsolete files that are removed from nav/layout
    old_files = [
        "results.html", "book-strategy-call.html", "services.html",
        "seo.html", "aeo.html", "geo.html", "branding.html", 
        "meta-ads.html", "google-ads.html", "ai-video-creation.html", 
        "reel-creation.html", "content-creation.html"
    ]
    for old_file in old_files:
        if os.path.exists(old_file):
            try:
                os.remove(old_file)
                print(f"Removed obsolete file: {old_file}")
            except Exception as e:
                print(f"Failed to remove {old_file}: {e}")

if __name__ == "__main__":
    main()
