// ============================================================
// theme.js — Dynamic Theme Engine
// ============================================================
// This engine makes each event look completely different
// by reading a theme_config JSON object and applying it
// to the current page — without any code changes.
//
// EXAMPLE theme_config:
// {
//   "primary_color": "#7F77DD",
//   "font": "Inter",
//   "layout": "centered",
//   "logo_url": "https://example.com/logo.png"
// }
//
// HOW IT WORKS:
//   1. We set CSS custom properties (--primary-color, etc.)
//      on the :root element. Our CSS uses these variables,
//      so everything updates automatically.
//   2. We dynamically load a Google Font by injecting a
//      <link> tag into the <head>.
//   3. We adjust the page layout (centered vs. wide).
//   4. We swap the nav logo image.
//
// WHY CSS CUSTOM PROPERTIES?
//   CSS custom properties (aka CSS variables) let us change
//   styles from JavaScript without touching individual elements.
//   If our CSS says `background: var(--primary-color)`,
//   we just change the variable and EVERYTHING using it updates.
// ============================================================


/**
 * Apply a theme configuration to the current page.
 * 
 * @param {object} themeConfig - The theme_config JSON from the event.
 *   Supported properties:
 *     primary_color {string} - Hex color like "#7F77DD"
 *     font          {string} - Google Font name like "Inter"
 *     layout        {string} - "centered" or "wide"
 *     logo_url      {string} - URL of a logo image
 * 
 * HOW TO USE:
 *   // On the event detail page, after fetching the event:
 *   applyTheme(event.theme_config);
 */
function applyTheme(themeConfig) {
    if (!themeConfig || typeof themeConfig !== 'object') {
        console.log('No theme config provided, using defaults.');
        return;
    }

    console.log('Applying theme:', themeConfig);

    // 1. Apply primary color
    if (themeConfig.primary_color) {
        applyPrimaryColor(themeConfig.primary_color);
    }

    // 2. Apply font
    if (themeConfig.font) {
        applyFont(themeConfig.font);
    }

    // 3. Apply layout
    if (themeConfig.layout) {
        applyLayout(themeConfig.layout);
    }

    // 4. Apply logo
    if (themeConfig.logo_url) {
        applyLogo(themeConfig.logo_url);
    }
}


/**
 * Apply a primary color to the page.
 * 
 * This sets the CSS variable --primary-color on :root,
 * which cascades to all elements using that variable.
 * 
 * We also compute a lighter and darker shade for hover
 * states and backgrounds.
 * 
 * @param {string} hexColor - Hex color string like "#7F77DD"
 */
function applyPrimaryColor(hexColor) {
    const root = document.documentElement;

    // Set the main color
    root.style.setProperty('--cf-primary', hexColor);

    // Compute lighter version (for backgrounds, hover states)
    // We do this by converting hex to HSL and adjusting lightness
    const hsl = hexToHSL(hexColor);

    // Lighter shade: increase lightness by 30%
    const lighterL = Math.min(hsl.l + 30, 95);
    root.style.setProperty('--cf-primary-light', `hsl(${hsl.h}, ${hsl.s}%, ${lighterL}%)`);

    // Darker shade: decrease lightness by 15%
    const darkerL = Math.max(hsl.l - 15, 10);
    root.style.setProperty('--cf-primary-dark', `hsl(${hsl.h}, ${hsl.s}%, ${darkerL}%)`);

    // Also set RGB components for use with rgba()
    const rgb = hexToRGB(hexColor);
    root.style.setProperty('--cf-primary-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`);

    // Override Bootstrap's btn-primary by injecting a <style> block
    // This is necessary because Bootstrap uses its own internal vars
    injectStyleOverride(`
        .btn-primary {
            background-color: ${hexColor} !important;
            border-color: ${hexColor} !important;
        }
        .btn-primary:hover {
            background-color: hsl(${hsl.h}, ${hsl.s}%, ${darkerL}%) !important;
            border-color: hsl(${hsl.h}, ${hsl.s}%, ${darkerL}%) !important;
        }
        .btn-outline-primary {
            color: ${hexColor} !important;
            border-color: ${hexColor} !important;
        }
        .btn-outline-primary:hover {
            background-color: ${hexColor} !important;
            border-color: ${hexColor} !important;
            color: #fff !important;
        }
        .text-primary {
            color: ${hexColor} !important;
        }
        .bg-primary {
            background-color: ${hexColor} !important;
        }
        .border-primary {
            border-color: ${hexColor} !important;
        }
        .progress-bar {
            background-color: ${hexColor} !important;
        }
        a {
            color: ${hexColor};
        }
        a:hover {
            color: hsl(${hsl.h}, ${hsl.s}%, ${darkerL}%);
        }
        .navbar-themed {
            background-color: ${hexColor} !important;
        }
    `);
}


/**
 * Dynamically load a Google Font and apply it to the page.
 * 
 * @param {string} fontName - Google Font name like "Inter", "Poppins", "Roboto"
 * 
 * HOW IT WORKS:
 *   1. We create a <link> tag pointing to Google Fonts API
 *   2. We append it to the <head>
 *   3. We set body's font-family to use this font
 *   4. The browser downloads the font and applies it
 */
function applyFont(fontName) {
    // Don't load the same font twice
    const existingLink = document.getElementById('theme-font-link');
    if (existingLink) {
        existingLink.remove();
    }

    // Create the Google Fonts link
    // We URL-encode the font name (e.g. "Open Sans" → "Open+Sans")
    const link = document.createElement('link');
    link.id = 'theme-font-link';
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@300;400;500;600;700&display=swap`;
    document.head.appendChild(link);

    // Apply the font to the body
    document.body.style.fontFamily = `'${fontName}', sans-serif`;

    // Also update headings
    injectStyleOverride(`
        body, h1, h2, h3, h4, h5, h6, .navbar-brand, .card-title {
            font-family: '${fontName}', sans-serif !important;
        }
    `, 'theme-font-style');
}


/**
 * Apply a layout mode to the page.
 * 
 * @param {string} layout - "centered" or "wide"
 * 
 * "centered" → restricts content to 800px max-width (good for blogs, reading)
 * "wide"     → uses full container width (good for dashboards, galleries)
 */
function applyLayout(layout) {
    const mainContent = document.getElementById('main-content') || document.querySelector('main') || document.querySelector('.container');
    
    if (!mainContent) return;

    switch (layout) {
        case 'centered':
            mainContent.style.maxWidth = '800px';
            mainContent.style.margin = '0 auto';
            break;
        case 'wide':
            mainContent.style.maxWidth = '100%';
            mainContent.style.margin = '0';
            break;
        default:
            // Leave as-is
            break;
    }
}


/**
 * Replace the navigation logo image.
 * 
 * @param {string} logoUrl - URL of the new logo image
 */
function applyLogo(logoUrl) {
    const logoImg = document.getElementById('nav-logo-img');
    if (logoImg) {
        logoImg.src = logoUrl;
        logoImg.style.display = 'inline-block';
    }
}


// ============================================================
// UTILITY FUNCTIONS
// ============================================================


/**
 * Inject a <style> block into the page.
 * Used to override Bootstrap styles dynamically.
 * 
 * @param {string} css - CSS string to inject
 * @param {string} id  - Optional ID for the style element (to avoid duplicates)
 */
function injectStyleOverride(css, id = 'theme-color-overrides') {
    // Remove existing override with the same ID
    const existing = document.getElementById(id);
    if (existing) {
        existing.remove();
    }

    const style = document.createElement('style');
    style.id = id;
    style.textContent = css;
    document.head.appendChild(style);
}


/**
 * Convert a hex color to HSL (Hue, Saturation, Lightness).
 * 
 * @param {string} hex - Hex color like "#7F77DD"
 * @returns {object} { h, s, l } where h is 0-360, s and l are 0-100
 * 
 * WHY HSL?
 *   HSL makes it easy to create color variations:
 *   - To make a color lighter: increase L
 *   - To make a color darker: decrease L
 *   - To make it more vibrant: increase S
 *   This is much harder to do with hex or RGB.
 */
function hexToHSL(hex) {
    // Remove the # if present
    hex = hex.replace('#', '');

    // Parse hex to RGB (0-255 each)
    const r = parseInt(hex.substring(0, 2), 16) / 255;
    const g = parseInt(hex.substring(2, 4), 16) / 255;
    const b = parseInt(hex.substring(4, 6), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const diff = max - min;

    let h = 0;
    let s = 0;
    let l = (max + min) / 2;

    if (diff !== 0) {
        s = l > 0.5 ? diff / (2 - max - min) : diff / (max + min);

        switch (max) {
            case r:
                h = ((g - b) / diff + (g < b ? 6 : 0)) * 60;
                break;
            case g:
                h = ((b - r) / diff + 2) * 60;
                break;
            case b:
                h = ((r - g) / diff + 4) * 60;
                break;
        }
    }

    return {
        h: Math.round(h),
        s: Math.round(s * 100),
        l: Math.round(l * 100)
    };
}


/**
 * Convert a hex color to RGB.
 * 
 * @param {string} hex - Hex color like "#7F77DD"
 * @returns {object} { r, g, b } each 0-255
 */
function hexToRGB(hex) {
    hex = hex.replace('#', '');
    return {
        r: parseInt(hex.substring(0, 2), 16),
        g: parseInt(hex.substring(2, 4), 16),
        b: parseInt(hex.substring(4, 6), 16)
    };
}
