/**
 * ST Manager - SillyTavern Server Plugin
 *
 * This is the entry point for the SillyTavern server plugin.
 * It exports `init`, `exit`, and `info` as required by the ST plugin loader.
 *
 * Routes are mounted at: /api/plugins/st-manager/
 * UI is served at:       /api/plugins/st-manager/ui/
 */

const path = require('path');

const info = {
    id: 'st-manager',
    name: 'ST Manager',
    description: 'SillyTavern content manager - manage characters, worlds, chats, and personas',
};

/**
 * Initialize the plugin.
 * @param {import('express').Router} router - Express router mounted at /api/plugins/st-manager/
 */
async function init(router) {
    const express = require('express');

    // Import and register all API routes from the compiled server code.
    const { registerRoutes } = require('./server-dist/index');
    registerRoutes(router);

    // Serve the built React SPA frontend under /ui/
    const publicDir = path.join(__dirname, 'public');
    router.use('/ui', express.static(publicDir, {
        index: 'index.html',
        maxAge: '1h',
        etag: true,
    }));

    // Fallback: serve index.html for any unmatched /ui/* route (SPA client-side routing)
    router.get('/ui/*', (_req, res) => {
        res.sendFile(path.join(publicDir, 'index.html'));
    });

    console.log('[ST Manager] Plugin loaded. UI available at /api/plugins/st-manager/ui/');
}

/**
 * Cleanup when the server shuts down.
 */
async function exit() {
    console.log('[ST Manager] Plugin unloaded.');
}

module.exports = { init, exit, info };
