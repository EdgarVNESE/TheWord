const xmlUtils = {
    escapeXml: function(str) {return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');},
    normalizePlaceholders: function(text) {
        let result = text;
        for (let i = 0; i < 5; i++) {
            result = result.replace(/\{\{([^}]*)<\/w:t><w:t[^>]*>([^}]*)\}\}/g, '{{$1$2}}');
            result = result.replace(/\{\{([^}]*)<\/w:t><\/w:r><w:r[^>]*><w:t[^>]*>([^}]*)\}\}/g, '{{$1$2}}');
            result = result.replace(/\{<\/w:t><w:t[^>]*>\{/g, '{{');
            result = result.replace(/\}<\/w:t><w:t[^>]*>\}/g, '}}');
            result = result.replace(/\{<\/w:t><\/w:r><w:r[^>]*><w:t[^>]*>\{/g, '{{');
            result = result.replace(/\}<\/w:t><\/w:r><w:r[^>]*><w:t[^>]*>\}/g, '}}');
            result = result.replace(/\{([^{}<]*)<\/w:t><w:t[^>]*>([^{}<]*)\}/g, '{$1$2}');
            result = result.replace(/\{([^{}<]*)<\/w:t><\/w:r><w:r[^>]*><w:t[^>]*>([^{}<]*)\}/g, '{$1$2}');
        }
        result = result.replace(/\{\{[^}]*<[^>]*>[^}]*\}\}/g, (match) => {
            const textContent = match.replace(/<[^>]*>/g, '').replace(/[{}]/g, '');
            if (textContent.trim() && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(textContent.trim())) {return `{{${textContent.trim()}}}`;}
            return '';
        });
        result = result.replace(/\}\}+}/g, '}}');
        result = result.replace(/\{\{[^a-zA-Z_][^}]*\}\}/g, (match) => {
            const content = match.replace(/[{}]/g, '').trim();
            if (content && /^((?:Noi_tt|Dchi_dat))\d+\*$/.test(content)) {
                return `{{${content}}}`;
            }
            return '';
        });
        result = result.replace(/\{\{[^}]*\s+[^}]*\}\}/g, (match) => {
            const content = match.replace(/[{}]/g, '').trim();
            if (content && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(content)) {return `{{${content}}}`;}
            return '';
        });
        return result;
    },
    replaceM2: function(text) {return text.replace(/(m2)/g, 'm²');},
    toTitleCase: function(str) {
        if (!str || typeof str !== 'string') return str;
        return str.toLowerCase().split(' ').map(word => {if (word.length === 0) return word; return word.charAt(0).toUpperCase() + word.slice(1);}).join(' ');
    },
    checkRemovalPolicy: function(subgroupsInParagraph, placeholders, options, data) {
         if (!options || !options.phMapping || !options.visibleSubgroups || subgroupsInParagraph.size === 0) {return false;} 
         const enabledGroups = options.enabledGroups || new Set();
         const shouldRemove = Array.from(subgroupsInParagraph).every(subgroupId => {
             let belongsToDisabledGroup = false;
             if (enabledGroups.size > 0) {
                 const subgroupGroup = Object.keys(options.phMapping).find(ph => {
                     const phDef = options.phMapping[ph];
                     return phDef && phDef.subgroup === subgroupId;
                 });
                 if (subgroupGroup) {
                     const groupKey = options.phMapping[subgroupGroup].group;
                     belongsToDisabledGroup = !enabledGroups.has(groupKey);
                 }
             }
             const isVisible = options.visibleSubgroups.has(subgroupId);
             const subgroupPhs = placeholders.filter(ph => {
                 if (ph.endsWith('TXT') || ph.endsWith('VND')) {
                    const basePh = ph.slice(0, -3);
                    let basePhDef = options.phMapping[basePh];
                    if (!basePhDef && options.aliasMap && options.aliasMap[basePh]) {
                        const resolvedBase = options.aliasMap[basePh];
                        basePhDef = options.phMapping[resolvedBase];
                    }
                    if (basePhDef) {return basePhDef.subgroup === subgroupId;}
                 }
                 let phDef = options.phMapping[ph];
                 if (!phDef && options.aliasMap && options.aliasMap[ph]) {
                    const resolvedPh = options.aliasMap[ph];
                    phDef = options.phMapping[resolvedPh];
                 }
                 return phDef && phDef.subgroup === subgroupId;
             });

             if (subgroupPhs.length === 0) {return true;}
             const allEmpty = subgroupPhs.every(ph => {
                 const actualPh = (options.aliasMap && options.aliasMap[ph]) || ph;
                 let checkPh = actualPh;
                 if (actualPh.endsWith('TXT')) {checkPh = actualPh.slice(0, -3);}
                 else if (actualPh.endsWith('VND')) {
                    checkPh = actualPh.slice(0, -3);
                 }
                 const value = data[checkPh];
                 const isEmpty = !value || value.toString().trim() === '';
                 return isEmpty;
             });
             const willRemove = ((!isVisible && allEmpty) || belongsToDisabledGroup);
             return willRemove;
         });
         return shouldRemove;
    },
    replaceM2InXml: function(xml) {
        return xml.replace(/(<w:t[^>]*>)([^<]*?)(m2)([^<]*?)(<\/w:t>)/g, (match, openTag, before, m2, after, closeTag) => {
            return `${openTag}${before}m²${after}${closeTag}`;
        });
    },
    replaceTabsInXml: function(xml) {
        return xml.replace(/<w:t(\s+xml:space="preserve")?>([^<]*)<\/w:t>/g, (match, spaceAttr, text) => {
            if (!text.includes('\t')) return match;
            const space = spaceAttr || '';
            const parts = text.split('\t');
            return parts.map((part, i) => {
                let segment = `<w:t${space}>${part}</w:t>`;
                if (i < parts.length - 1) segment += '<w:tab/>';
                return segment;
            }).join('');
        });
    },
    cleanCommaSegments: function(text) {
        if (!text) return '';
        const connectingWords = ['đồng thuận', 'cùng', 'và', 'được', 'là', 'có', 'do', 'tại', 'theo'];
        const parts = text.split(',').map(p => p.trim()).filter(p => p.length > 0 && p !== '');
        if (parts.length === 0) return ''; 
        const result = [];
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            const nextPart = i < parts.length - 1 ? parts[i + 1] : null;
            const nextStartsWithConnectingWord = nextPart && connectingWords.some(word => nextPart.toLowerCase().startsWith(word));
            if (nextStartsWithConnectingWord) {
                result.push(part);
            } else if (i === parts.length - 1) {
                result.push(part);
            } else {
                result.push(part + ',');
            }
        }
        return result.join(' ').trim();
    }
};

module.exports = xmlUtils;