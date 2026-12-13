/**
 * TweetRemovalTool — v1.0
 *
 * A user-assisted, browser-based utility for reviewing and managing
 * posts from the currently authenticated Twitter/X account.
 *
 * ARCHITECTURE OVERVIEW
 * - Operates entirely within the active browser session (no external services).
 * - Adds a sidebar interface for review, selection, and execution.
 * - Encapsulated within an IIFE to maintain local scope and prevent duplicate instances.
 *
 * TECHNICAL APPROACH
 * - Reads active GraphQL operation IDs and endpoints from JavaScript bundles
 *   already loaded by the official web client.
 * - Reuses the existing authentication context (cookies, headers) present
 *   in the browser session; no credentials are collected or stored.
 * - Retrieves tweet data via the same internal endpoints utilised by the
 *   platform's own web interface.
 *
 * SAFETY & USER CONTROL
 * - All actions are explicitly initiated by the user via clearly visible UI controls.
 * - Items are stored locally in memory for review prior to action.
 * - Destructive operations require manual confirmation from the user.
 * - Does not modify, intercept, or override Twitter/X client behaviour.
 */


// This tool operates as an interactive browser extension requiring manual user input.
// It adds a sidebar UI element to the page but does not modify, intercept, or override
// Twitter/X's client-side code. It only issues the same network requests that the official
// web interface issues in response to user actions.

(function() {
    // Prevent multiple instances of the sidebar from being added
    if (document.getElementById('trt-sidebar')) return;

    // UI Definition: Contains the CSS and HTML structure for the sidebar
    const HTML_TEMPLATE = `
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
        #trt-sidebar { position: fixed; top: 0; right: 0; width: 450px; height: 100vh; background: rgba(0,0,0,0.95); color: #fff; z-index: 999999; font-family: Inter, -apple-system, sans-serif; display: flex; flex-direction: column; border-left: 1px solid #333; backdrop-filter: blur(15px); box-shadow: -10px 0 30px rgba(0,0,0,0.8); }
        .trt-header { padding: 24px; border-bottom: 1px solid #2f3336; }
        .trt-title-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
        .trt-title { font-size: 16px; font-weight: 700; letter-spacing: 0.5px; color: #1d9bf0; text-transform: uppercase; }
        #trt-status { font-size: 12px; color: #71767b; font-family: ui-monospace, monospace; }
        .trt-close { background: #202327; border: none; color: #fff; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: 0.2s; }
        .trt-close:hover { background: #f4212e; }
        .trt-content { flex: 1; overflow-y: auto; padding: 0; scrollbar-width: thin; scrollbar-color: #333 transparent; }
        .trt-content-inner { padding: 0 16px; }
        .trt-stats-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin: 16px 0; }
        .trt-stat-card { background: rgba(22,24,28,0.8); border: 1px solid #2f3336; padding: 12px 4px; border-radius: 12px; text-align: center; }
        .trt-stat-val { display: block; font-size: 18px; font-weight: 700; }
        .trt-stat-lbl { display: block; font-size: 9px; color: #71767b; text-transform: uppercase; margin-top: 2px; }
        .trt-sticky-controls { position: sticky; top: 0; background: rgba(0,0,0,0.9); z-index: 10; padding: 16px 0; backdrop-filter: blur(8px); border-bottom: 1px solid #2f3336; margin-bottom: 16px; }
        .trt-input-group { margin: 16px 0; }
        .trt-label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 8px; color: #71767b; }
        .trt-input { width: 100%; padding: 12px; background: #16181c; border: 1px solid #2f3336; border-radius: 8px; color: #fff; font-size: 14px; box-sizing: border-box; }
        .trt-btn { width: 100%; padding: 12px; border: none; border-radius: 99px; font-weight: 700; font-size: 13px; cursor: pointer; transition: 0.2s; display: flex; align-items: center; justify-content: center; gap: 6px; }
        .trt-btn-blue { background: #1d9bf0; color: #fff; }
        .trt-btn-red { background: #f4212e; color: #fff; }
        .trt-btn-outline { background: transparent; border: 1px solid #536471; color: #fff; font-size: 11px; padding: 8px; }
        #trt-list-items { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding-bottom: 20px; }
        .trt-card { background: #16181c; border: 1px solid #2f3336; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; justify-content: space-between; min-height: 160px; transition: 0.2s; }
        .trt-card:hover { border-color: #444; background: #1c1f23; }
        .trt-card-meta { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .trt-id-badge { font-size: 9px; color: #fff; font-family: ui-monospace, monospace; background: #000; padding: 4px 8px; border-radius: 4px; border: 1px solid #333; letter-spacing: 0.5px; }
        .trt-checkbox { width: 18px; height: 18px; cursor: pointer; accent-color: #1d9bf0; }
        .trt-card-date-container { margin-bottom: 8px; }
        .trt-card-date { font-size: 11px; color: #1d9bf0; font-weight: 700; }
        .trt-card-time { font-size: 10px; color: #71767b; font-weight: 400; display: block; margin-top: 1px; }
        .trt-card-body { line-height: 1.4; font-size: 12px; color: #e7e9ea; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; margin-bottom: 10px; }
        .trt-view-btn { font-size: 10px; background: #2f3336; color: #fff; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; text-decoration: none; display: inline-block; text-align: center; font-weight: 600; transition: 0.2s; align-self: flex-start; }
        .trt-footer { padding: 20px; border-top: 1px solid #2f3336; background: #000; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        .trt-pulse { color: #1d9bf0; animation: pulse 2s infinite; font-weight: bold; }
        .trt-error-text { color: #f4212e; font-weight: bold; }
    </style>
    <div class="trt-header">
        <div class="trt-title-row">
            <div class="trt-title">Tweet Removal Tool v1.0.7</div>
            <button class="trt-close" id="trt-close-btn">&times;</button>
        </div>
        <div id="trt-status">System Standby</div>
    </div>
    <div class="trt-content">
        <div class="trt-content-inner">
            <!-- Setup View: Account Identification -->
            <div id="trt-setup-ui">
                <div class="trt-input-group">
                    <span class="trt-label">Account Handle</span>
                    <input type="text" id="trt-handle" class="trt-input" placeholder="Scanning..." readonly>
                </div>
                <div class="trt-input-group">
                    <span class="trt-label">Account UID</span>
                    <input type="text" id="trt-uid" class="trt-input" placeholder="Scanning..." readonly>
                </div>
                <button class="trt-btn trt-btn-blue" id="trt-init-btn">Initialise Search</button>
            </div>
            <!-- List View: Displaying Retrieved Tweets -->
            <div id="trt-list-ui" style="display:none;">
                <div class="trt-sticky-controls">
                    <div class="trt-stats-grid">
                        <div class="trt-stat-card"><span class="trt-stat-val" id="trt-current-count">0</span><span class="trt-stat-lbl">Found</span></div>
                        <div class="trt-stat-card"><span class="trt-stat-val" id="trt-count">0</span><span class="trt-stat-lbl">Selected</span></div>
                        <div class="trt-stat-card"><span class="trt-stat-val" id="trt-deleted-count">0</span><span class="trt-stat-lbl">Deleted</span></div>
                    </div>
                    <div style="display:flex; gap:6px; margin-top:8px; justify-content:center;">
                        <button class="trt-btn trt-btn-outline" id="trt-select-all-btn">Select All</button>
                        <button class="trt-btn trt-btn-outline" id="trt-load-more">Load More</button>
                        <button class="trt-btn trt-btn-outline" id="trt-top-btn">↑ Top</button>
                    </div>
                </div>
                <button class="trt-btn trt-btn-blue" id="trt-profile-scan" style="margin:12px 0">Collect from profile (scroll)</button>
                <div id="trt-list-items"></div>
            </div>
        </div>
    </div>
    <!-- Footer: Batch Actions -->
    <div class="trt-footer" id="trt-actions" style="display:none;">
        <button class="trt-btn trt-btn-red" id="trt-delete-btn">Delete Selected Items</button>
    </div>
    `;

    /**
     * GraphQLEndpointResolution 
     * Reads X.com's loaded JavaScript bundles to find the active GraphQL query IDs
     * and the Bearer token already present in the authenticated session.
     */
    class GraphQLEndpointResolution {
        constructor() {
            this.registry = new Map();
            this.bearer = null;
            this.patterns = {
                // Regex to find the hardcoded Bearer token in X's source code
                bearer: /"Bearer\s([a-zA-Z0-9%._-]+)"/,
                // Regex to find GraphQL operation definitions (ID + Name)
                operation: /queryId:"([a-zA-Z0-9_-]+)",operationName:"([a-zA-Z0-9_-]+)"/g
            };
        }

        /**
         * Orchestrates the resolution process by reading inline and external scripts
         * already loaded by the official web client.
         */
        async discover() {
            const scripts = Array.from(document.querySelectorAll('script'));
            const external = scripts.filter(s => s.src).map(s => s.src);
            const inline = scripts.filter(s => !s.src).map(s => s.textContent);

            // Scan inline scripts first (faster)
            inline.forEach(text => this.scanText(text));

            // Prioritise the 'main' bundle where endpoints are usually defined
            const sortedExternal = external.sort((a, b) => a.includes('main.') ? -1 : 0);

            for (const url of sortedExternal) {
                // Exit early if we found our key endpoints and token
                if (this.registry.has('DeleteTweet') && this.registry.has('UserOriginalsTimeline') && this.bearer) break;
                try {
                    const response = await fetch(url);
                    const text = await response.text();
                    this.scanText(text);
                } catch (e) { /* Silent fail for cross-origin or network issues */ }
            }
            return { bearer: this.bearer, endpoints: Object.fromEntries(this.registry) };
        }

        /**
         * Reads a string of code for Bearer tokens and GraphQL operations
         * already present in the loaded JavaScript.
         */
        scanText(text) {
            if (!this.bearer) {
                const bMatch = text.match(this.patterns.bearer);
                if (bMatch) this.bearer = `Bearer ${bMatch[1]}`;
            }
            let match;
            this.patterns.operation.lastIndex = 0; // Reset regex state
            while ((match = this.patterns.operation.exec(text)) !== null) {
                this.registry.set(match[2], {
                    queryId: match[1],
                    endpoint: `/i/api/graphql/${match[1]}/${match[2]}`
                });
            }
        }
    }

    /**
     * TweetRemovalTool
     * Main controller class for UI management, API interaction, and state.
     */
    class TweetRemovalTool {
        constructor() {
            this.discovery = new GraphQLEndpointResolution();
            const identity = this.resolveIdentity();
            
            // Authentication state extracted from current session
            this.auth = {
                bearer: null,
                // Reuse CSRF token from cookies (required for POST requests)
                csrf: document.cookie.match(/ct0=([^;]+)/)?.[1],
                uid: identity.uid,
                handle: identity.handle,
                endpoints: {}
            };

            // Standard feature flags used by the X web client for GraphQL queries
            this.apiConfig = {
                features: {"rweb_video_screen_enabled":false,"profile_label_improvements_pcf_label_in_post_enabled":true,"responsive_web_profile_redirect_enabled":false,"rweb_tipjar_consumption_enabled":true,"verified_phone_label_enabled":false,"creator_subscriptions_tweet_preview_api_enabled":true,"responsive_web_graphql_timeline_navigation_enabled":true,"responsive_web_graphql_skip_user_profile_image_extensions_enabled":false,"premium_content_api_read_enabled":false,"communities_web_enable_tweet_community_results_fetch":true,"c9s_tweet_anatomy_moderator_badge_enabled":true,"responsive_web_grok_analyze_button_fetch_trends_enabled":false,"responsive_web_grok_analyze_post_followups_enabled":true,"responsive_web_jetfuel_frame":true,"responsive_web_grok_share_attachment_enabled":true,"responsive_web_grok_annotations_enabled":false,"articles_preview_enabled":true,"responsive_web_edit_tweet_api_enabled":true,"graphql_is_translatable_rweb_tweet_is_translatable_enabled":true,"view_counts_everywhere_api_enabled":true,"longform_notetweets_consumption_enabled":true,"responsive_web_twitter_article_tweet_consumption_enabled":true,"tweet_awards_web_tipping_enabled":false,"responsive_web_grok_show_grok_translated_post":false,"responsive_web_grok_analysis_button_from_backend":true,"post_ctas_fetch_enabled":true,"creator_subscriptions_quote_tweet_preview_enabled":false,"freedom_of_speech_not_reach_fetch_enabled":true,"standardized_nudges_misinfo":true,"tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled":true,"longform_notetweets_rich_text_read_enabled":true,"longform_notetweets_inline_media_enabled":true,"responsive_web_grok_image_annotation_enabled":true,"responsive_web_grok_imagine_annotation_enabled":true,"responsive_web_grok_community_note_auto_translation_is_enabled":false,"responsive_web_enhance_cards_enabled":false},
                fieldToggles: {"withArticlePlainText":false}
            };

            // Application state
            this.state = { 
                vault: new Map(),     // Retrieved tweets (ID -> Data)
                queue: new Set(),     // IDs selected for deletion
                deleted: new Set(),   // IDs successfully deleted
                isFetching: false,    // Guard against concurrent fetch calls
                cursor: null,
                exhausted: false,
                isDeleting: false
            };
            try {
                const saved = JSON.parse(sessionStorage.getItem('trt-confirmed-deleted:' + this.auth.uid) || '[]');
                if (Array.isArray(saved)) this.state.deleted = new Set(saved.filter(id => typeof id === 'string' && /^\d+$/.test(id)));
            } catch (_) { /* Storage may be unavailable; retain in-memory protection. */ }
        }

        /**
         * Attempts to find the current user's ID and handle from Cookies 
         * and the internal Redux/Initial state window object.
         */
        resolveIdentity() {
            let uid = document.cookie.match(/twid=u%3D(\d+)/)?.[1];
            let handle = "Unknown";
            try {
                // Check X's internal state object first
                if (window.__INITIAL_STATE__?.session?.user_id === uid) {
                    const entities = window.__INITIAL_STATE__.entities?.users?.entities;
                    if (entities && entities[uid]) {
                        handle = entities[uid].screen_name;
                    }
                }
                // Fallback: Scrape from the UI sidebar profile link
                if (handle === "Unknown") {
                    const profileLink = document.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
                    if (profileLink) {
                        handle = profileLink.getAttribute('href').replace('/', '');
                    }
                }
            } catch (e) { console.warn("TRT Identity Resolve Error:", e); }
            return { uid, handle };
        }

        // Helper for DOM access
        get(id) { return document.getElementById(id); }

        /**
         * Bootstraps the tool: Builds UI and begins endpoint resolution.
         */
        async start() {
            this.buildUI();
            this.log("Analysing Registry...");
            const disc = await this.discovery.discover();
            this.auth.bearer = disc.bearer;
            this.auth.endpoints = disc.endpoints;

            if (this.auth.bearer && this.auth.endpoints['UserTweets'] && this.auth.endpoints['DeleteTweet']) {
                this.log("Security Verified");
                this.get('trt-uid').value = this.auth.uid || "Not Detected";
                this.get('trt-handle').value = this.auth.handle !== "Unknown" ? `@${this.auth.handle}` : "Unknown (Using UID)";
            } else {
                this.log("<span class='trt-error-text'>Registry Error: Incomplete Discovery</span>");
            }
        }

        /**
         * Clears all local data and UI items.
         */
        flushState() {
            this.state.vault.clear();
            this.state.queue.clear();
            // Keep confirmed-deleted IDs across sidebar reopen and tab refresh.
            this.state.cursor = null;
            this.state.exhausted = false;
            const itemsList = this.get('trt-list-items');
            if (itemsList) itemsList.innerHTML = '';
        }

        /**
         * Inserts the HTML template into the DOM and binds event listeners.
         */
        buildUI() {
            const panel = document.createElement('div');
            panel.id = 'trt-sidebar';
            panel.innerHTML = HTML_TEMPLATE;
            document.body.appendChild(panel);

            // Button bindings
            this.get('trt-init-btn').onclick = () => this.fetchTweets();
            this.get('trt-load-more').onclick = () => this.fetchTweets();
            this.get('trt-profile-scan').onclick = () => this.scanProfile();
            this.get('trt-delete-btn').onclick = () => this.executeDeletion();
            this.get('trt-close-btn').onclick = () => { this.flushState(); panel.remove(); };
            this.get('trt-select-all-btn').onclick = () => this.toggleSelectAll();
            this.get('trt-top-btn').onclick = () => {
                const container = document.querySelector('.trt-content');
                if (container) container.scrollTo({ top: 0, behavior: 'smooth' });
            };
        }

        /**
         * Updates the status text in the header.
         */
        log(msg) {
            const el = this.get('trt-status');
            if (el) el.innerHTML = msg.includes("ing") ? `<span class="trt-pulse">●</span> ${msg}` : msg;
        }

        /**
         * Fetches user tweets using the resolved GraphQL endpoint.
         */
        async scanProfile() {
            if (this.state.isFetching || this.state.isDeleting) return;
            if (this.state.scanningProfile) { this.state.scanningProfile = false; return; }
            const account = location.pathname.split('/').filter(Boolean)[0];
            const ownProfile = document.querySelector('a[href="/settings/profile"]');
            if (!account || !ownProfile) return this.log("Open your own profile with Edit profile visible before collecting.");
            if (!confirm("Read posts from @" + account + " while scrolling? This does not delete anything.")) return;
            this.state.scanningProfile = true;
            this.get('trt-profile-scan').innerText = 'Stop collecting';
            let idle = 0;
            try {
                for (let page = 0; page < 400 && this.state.scanningProfile; page++) {
                    const before = this.state.vault.size;
                    for (const article of document.querySelectorAll('article')) {
                        const dated = Array.from(article.querySelectorAll('a[href]')).find(a => a.querySelector('time'));
                        if (!dated) continue;
                        const url = new URL(dated.href, location.origin);
                        const match = url.pathname.match(/^\/([^/]+)\/status\/(\d+)$/);
                        if (!match || match[1].toLowerCase() !== account.toLowerCase()) continue;
                        const id = match[2];
                        if (this.state.deleted.has(id)) continue;
                        const time = dated.querySelector('time');
                        const text = article.querySelector('[data-testid="tweetText"]');
                        this.state.vault.set(id, {id, text: text ? text.innerText : '[Media-only post]', date: time.dateTime, timestamp: Date.parse(time.dateTime) || 0});
                    }
                    this.renderList();
                    idle = this.state.vault.size === before ? idle + 1 : 0;
                    this.log('Collecting profile: ' + this.state.vault.size + ' posts. No deletions.');
                    if (idle >= 12) break;
                    window.scrollBy(0, Math.max(500, window.innerHeight * 0.8));
                    await new Promise(resolve => setTimeout(resolve, 1800));
                }
                this.log('Profile collection stopped: ' + this.state.vault.size + ' posts loaded. Review before deleting; this may be a partial list.');
            } finally {
                this.state.scanningProfile = false;
                this.get('trt-profile-scan').innerText = 'Collect from profile (scroll)';
            }
        }

        async fetchTweets() {
            if (this.state.isFetching || this.state.isDeleting) return;
            if (this.state.exhausted) return this.log("No more posts returned by X.");
            if (!this.auth.bearer || !this.auth.uid) return this.log("Session unavailable. Refresh X and reopen the tool.");
            if (!this.auth.endpoints.UserOriginalsTimeline && !this.auth.endpoints.UserTweets) return this.log("X timeline endpoint unavailable. No request sent.");
            this.state.isFetching = true;
            this.log(`Scanning API for @${this.auth.handle}...`);

            // Variables for the GraphQL query
            const variables = { 
                userId: this.auth.uid, 
                count: 40, 
                includePromotedContent: true, 
                withQuickPromoteEligibilityTweetFields: true, 
                withVoice: true,
                withArticlePlainText: false
            };
            
            if (this.state.cursor) variables.cursor = this.state.cursor;
            const target = this.auth.endpoints['UserOriginalsTimeline'] || this.auth.endpoints['UserTweets'];
            const url = `https://x.com${target.endpoint}?variables=${encodeURIComponent(JSON.stringify(variables))}&features=${encodeURIComponent(JSON.stringify(this.apiConfig.features))}&fieldToggles=${encodeURIComponent(JSON.stringify(this.apiConfig.fieldToggles))}`;

            try {
                const r = await fetch(url, { 
                    headers: { 
                        "authorization": this.auth.bearer, 
                        "x-csrf-token": this.auth.csrf, 
                        "x-twitter-active-user": "yes" 
                    }
                });
                if (!r.ok) {
                    const hints = {401: "Session expired. Refresh X and reopen the tool.", 403: "X denied access. Check the account in X; do not repeatedly retry.", 404: "X timeline endpoint changed or is unavailable.", 429: "X rate limit reached. Stop and wait before retrying."};
                    this.log("Fetch failed: HTTP " + r.status + ". " + (hints[r.status] || "X server error. Try later."));
                    return;
                }
                let data;
                try { data = await r.json(); }
                catch (_) { this.log("X returned a non-JSON response. Refresh X and check for account notices."); return; }
                if (Array.isArray(data.errors) && data.errors.length) {
                    const codes = data.errors.map(e => String(e.code || "unknown").replace(/[^a-zA-Z0-9_-]/g, "")).join(", ");
                    this.log("X API error code(s): " + codes + ". Loaded posts retained.");
                    return;
                }
                const before = this.state.vault.size;
                this.parseResponse(data);
                if (this.state.vault.size === before && !this.state.cursor) {
                    this.log("X returned no recognizable owned posts or pagination cursor. Account may still have posts; parser/API response needs diagnosis. Nothing deleted.");
                    return;
                }
                this.log("Loaded " + (this.state.vault.size - before) + " more; " + this.state.vault.size + " total." + (this.state.exhausted ? " End of returned timeline." : ""));
            } catch (e) { 
                this.log("Fetch failed: network/browser request error. Loaded posts retained; no deletion occurred."); 
            } finally { 
                this.state.isFetching = false; 
            }
        }

        /**
         * Deeply walks the nested GraphQL response object to find tweet results.
         * GraphQL responses for timelines are deeply nested and vary in structure.
         */
        parseResponse(obj) {
            let nextCursor = null;
            const findCursor = (value) => {
                if (!value || typeof value !== 'object') return;
                if (value.cursorType === 'Bottom' && typeof value.value === 'string') nextCursor = value.value;
                Object.values(value).forEach(findCursor);
            };
            findCursor(obj);
            const previousCursor = this.state.cursor;
            const walker = (o) => {
                if (!o || typeof o !== 'object') return;

                // Accept both direct Tweet objects and visibility-wrapped results.
                const result = o.__typename === 'TweetWithVisibilityResults' ? o.tweet : o;
                const legacy = result && result.legacy;
                const tweetId = result && (result.rest_id || result.id_str);
                const user = result && result.core && result.core.user_results && result.core.user_results.result;
                const userId = legacy && (legacy.user_id_str || (user && (user.rest_id || user.id_str)));
                const text = legacy && legacy.full_text;
                if (tweetId && text && userId && String(userId) === String(this.auth.uid) && !this.state.deleted.has(String(tweetId))) {
                    this.state.vault.set(String(tweetId), {
                        id: String(tweetId), text,
                        date: legacy.created_at,
                        timestamp: legacy.created_at ? new Date(legacy.created_at).getTime() : 0
                    });
                }

                // Recurse into all keys
                Object.keys(o).forEach(k => walker(o[k]));
            };
            
            walker(obj);
            // A response we cannot parse is NOT evidence the account is empty.
            this.state.exhausted = Boolean(nextCursor && nextCursor === previousCursor);
            if (nextCursor) this.state.cursor = nextCursor;
            this.renderList();
        }

        /**
         * Generates and updates the card UI for all items in the vault.
         */
        renderList() {
            this.get('trt-setup-ui').style.display = 'none';
            this.get('trt-list-ui').style.display = 'block';
            this.get('trt-actions').style.display = 'block';
            
            const list = this.get('trt-list-items');
            if (!list) return;
            
            // Sort by timestamp descending (newest first)
            const sortedItems = Array.from(this.state.vault.values())
                .filter(item => !this.state.deleted.has(item.id))
                .sort((a, b) => b.timestamp - a.timestamp);

            list.innerHTML = sortedItems.map(item => {
                const dateObj = item.date ? new Date(item.date) : null;
                const formattedDateTime = dateObj
                ? `${dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()} · ${dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`
                : 'Unknown Date';

                return `
                <div class="trt-card" id="card-${item.id}">
                    <div>
                        <div class="trt-card-meta">
                            <span class="trt-id-badge">${item.id}</span>
                            <input type="checkbox" class="trt-checkbox" data-tid="${item.id}" ${this.state.queue.has(item.id) ? 'checked' : ''}>
                        </div>
                        <div class="trt-card-date-container">
                        <div class="trt-card-date">${formattedDateTime}</div>
                        </div>
                        <div class="trt-card-body">${item.text}</div>
                    </div>
                    <a href="https://x.com/i/status/${item.id}" target="_blank" class="trt-view-btn">View Live</a>
                </div>
                `;
            }).join('');

            // Bind checkbox changes to the queue state
            list.querySelectorAll('.trt-checkbox').forEach(cb => {
                cb.onchange = (e) => {
                    if (this.state.isDeleting) { e.target.checked = this.state.queue.has(e.target.dataset.tid); return; }
                    const id = e.target.dataset.tid;
                    e.target.checked ? this.state.queue.add(id) : this.state.queue.delete(id);
                    this.updateCounters();
                };
            });
            this.updateCounters();
        }

        /**
         * Updates UI labels with current state counts.
         */
        updateCounters() {
            const cur = this.get('trt-current-count');
            const sel = this.get('trt-count');
            const del = this.get('trt-deleted-count');
            const btn = this.get('trt-delete-btn');

            if (cur) cur.innerText = this.state.vault.size;
            if (sel) sel.innerText = this.state.queue.size;
            if (del) del.innerText = this.state.deleted.size;
            
            if (btn) {
                btn.disabled = this.state.queue.size === 0 || this.state.isDeleting;
                btn.style.opacity = btn.disabled ? "0.5" : "1";
                btn.innerText = this.state.isDeleting ? "Deletion in progress..." : `Delete ${this.state.queue.size} Selected Items`;
            }
        }

        /**
         * Selects or deselects all currently visible items.
         */
        toggleSelectAll() {
            if (this.state.isDeleting) return;
            const cbs = document.querySelectorAll('.trt-checkbox');
            const allChecked = Array.from(cbs).every(c => c.checked);
            cbs.forEach(c => {
                c.checked = !allChecked;
                const id = c.dataset.tid;
                if (this.state.deleted.has(id)) { c.checked = false; this.state.queue.delete(id); return; }
                !allChecked ? this.state.queue.add(id) : this.state.queue.delete(id);
            });
            this.updateCounters();
        }

        /**
         * Processes the deletion queue sequentially with artificial delays 
         * to avoid overwhelming the platform and to align with normal interactive usage patterns.
         * All deletions require explicit user confirmation before execution.
         */
        deletionAcknowledged(data) {
            let hasError = false;
            const inspect = value => {
                if (!value || typeof value !== 'object') return;
                if ((Array.isArray(value.errors) && value.errors.length) || value.error ||
                    (typeof value.__typename === 'string' && /Error$/.test(value.__typename))) hasError = true;
                Object.values(value).forEach(inspect);
            };
            inspect(data);
            const results = data && data.data && data.data.delete_tweet && data.data.delete_tweet.tweet_results;
            if (hasError || !results || typeof results !== 'object' || Array.isArray(results)) return false;
            // X also acknowledges DeleteTweet with an empty tweet_results object.
            if (Object.keys(results).length === 0) return true;
            return Object.prototype.hasOwnProperty.call(results, 'result') &&
                results.result !== null && typeof results.result === 'object' && !Array.isArray(results.result);
        }

        showDeletionDiagnostic(id, response, data) {
            // Store only structural information, never headers, tokens or response values.
            const shape = (value, depth = 0) => {
                if (value === null) return 'null';
                if (depth >= 6) return Array.isArray(value) ? 'array' : typeof value;
                if (Array.isArray(value)) return value.slice(0, 3).map(v => shape(v, depth + 1));
                if (typeof value !== 'object') return typeof value;
                return Object.fromEntries(Object.entries(value).slice(0, 25)
                    .map(([k, v]) => [k.slice(0, 80), shape(v, depth + 1)]));
            };
            const codes = [];
            const walk = (v, depth = 0) => {
                if (!v || typeof v !== 'object' || depth > 10) return;
                if (Array.isArray(v.errors)) for (const e of v.errors) {
                    if (e && /^[0-9]{1,6}$/.test(String(e.code))) codes.push(String(e.code));
                }
                Object.values(v).forEach(x => walk(x, depth + 1));
            };
            walk(data);
            const diagnostic = {post_id: id, http_status: response.status,
                error_codes: [...new Set(codes)], response_shape: shape(data)};
            let panel = document.getElementById('trt-deletion-diagnostic');
            if (!panel) {
                panel = document.createElement('pre');
                panel.id = 'trt-deletion-diagnostic';
                panel.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;max-height:240px;overflow:auto;padding:10px;background:#222;color:#eee;font-size:11px;';
                this.get('trt-list-items').before(panel);
            }
            panel.textContent = 'Deletion diagnostic (no credentials):\n' + JSON.stringify(diagnostic, null, 2);
        }

        async executeDeletion() {
            if (this.state.isDeleting) return;
            if (this.state.scanningProfile || this.state.isFetching) return this.log("Wait for collection to stop before deleting.");
            const target = this.auth.endpoints['DeleteTweet'];
            if (!target) return this.log("Delete endpoint missing. No deletion started.");
            for (const id of this.state.deleted) this.state.queue.delete(id);
            const ids = Array.from(this.state.queue).filter(id => this.state.vault.has(id));
            if (!ids.length) return this.log("No remaining posts selected.");
            if (!confirm('Permanently delete ' + ids.length + ' selected posts?')) return;
            this.state.isDeleting = true;
            this.updateCounters();
            let succeeded = 0, stopped = '';
            try {
                for (const id of ids) {
                    if (this.state.deleted.has(id)) continue;
                    this.log('Deleting ' + id + ' (' + succeeded + ' confirmed this batch)...');
                    try {
                        const response = await fetch('https://x.com' + target.endpoint, {
                            method: 'POST',
                            headers: {authorization: this.auth.bearer, 'x-csrf-token': this.auth.csrf, 'content-type': 'application/json'},
                            body: JSON.stringify({variables: {tweet_id: id, dark_request: false}, queryId: target.queryId})
                        });
                        if (!response.ok) {
                            stopped = 'HTTP ' + response.status + (response.status === 429 ? ' (rate limited; wait before retrying)' : '');
                            break;
                        }
                        let data;
                        try { data = await response.json(); }
                        catch (_) { stopped = 'X returned non-JSON; deletion outcome unconfirmed'; break; }
                        if (!this.deletionAcknowledged(data)) {
                            this.showDeletionDiagnostic(id, response, data);
                            const codes = Array.isArray(data.errors) ? data.errors.map(e => String(e.code || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '')).join(',') : '';
                            stopped = codes ? 'X API error ' + codes : 'X did not acknowledge deletion in the expected response format; see diagnostic panel above the posts';
                            break;
                        }
                        this.state.deleted.add(id);
                        this.state.vault.delete(id);
                        this.state.queue.delete(id);
                        try { sessionStorage.setItem('trt-confirmed-deleted:' + this.auth.uid, JSON.stringify(Array.from(this.state.deleted))); } catch (_) {}
                        document.getElementById('card-' + id)?.remove();
                        succeeded++;
                        this.updateCounters();
                    } catch (_) {
                        stopped = 'Network error; current deletion outcome unconfirmed';
                        break;
                    }
                    await new Promise(resolve => setTimeout(resolve, 1200));
                }
            } finally {
                this.state.isDeleting = false;
                this.renderList();
                this.log((stopped ? 'STOPPED: ' + stopped + '. ' : 'Batch finished. ') + succeeded + ' deletions acknowledged by X; ' + this.state.queue.size + ' still selected.');
            }
        }

    }

    // Instantiate and start the tool
    new TweetRemovalTool().start();
})();