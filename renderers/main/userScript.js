window.PalmServiceBridge = {

}
/* eslint no-redeclare: 0 */
/* global fetch:writable */

// Перехватчик для JSON.parse
const origParse = JSON.parse;
JSON.parse = function () {
    const input = arguments[0];
    console.log('[JSON.parse] Input:', input);
    
    const result = origParse.apply(this, arguments);
    
    // Обработка рекламных полей
    if (result.advert) {
        console.warn('[JSON.parse] Clearing advert');
        result.advert = [];
    }
    
    console.log('[JSON.parse] Modified result:', result);
    return result;
};

// Перехватчик для fetch
const origFetch = window.fetch;
window.fetch = function () {
    const url = arguments[0];
    let options = arguments[1] || {};
    
    console.log('[fetch] Request URL:', url);
    
    // Логирование тела запроса
    if (options.body) {
        console.log('[fetch] Request body:', options.body);
        
        // Попытка обработки JSON-тела
        if (typeof options.body === 'string') {
            try {
                const jsonBody = JSON.parse(options.body);
                console.log('[fetch] Parsed JSON body:', jsonBody);
                
                // Модификация тела запроса
                if (jsonBody.adPlacements) {
                    console.log('[fetch] Removing adPlacements from request body');
                    delete jsonBody.adPlacements;
                }
                
                if (Array.isArray(jsonBody.adSlots)) {
                    console.log('[fetch] Removing adSlots from request body');
                    jsonBody.adSlots = [];
                }
                
                // Обновляем тело запроса
                options = {
                    ...options,
                    body: JSON.stringify(jsonBody)
                };
            } catch (e) {
                console.log('[fetch] Body is not JSON, skipping modification');
            }
        }
    }
    
    // Модификация URL
    let modifiedUrl = url;
    if (typeof url === 'string') {
        // Удаление рекламных параметров из URL
        if (url.includes('ad_placements') || url.includes('ad_slots')) {
            console.log('[fetch] Removing ad params from URL');
            modifiedUrl = url
                .replace(/[?&]ad_placements=[^&]*/g, '')
                .replace(/[?&]ad_slots=[^&]*/g, '')
                .replace(/\?&/, '?')
                .replace(/&&/g, '&')
                .replace(/[?&]$/, '');
        }
    }
    
    console.log('[fetch] Modified URL:', modifiedUrl);
    
    // Вызов оригинального fetch с модифицированными параметрами
    return origFetch(modifiedUrl, options)
        .then(response => {
            console.log(`[fetch] Response received for ${modifiedUrl}`, response);
            return response;
        })
        .catch(error => {
            console.error(`[fetch] Error for ${modifiedUrl}:`, error);
            throw error;
        });
};