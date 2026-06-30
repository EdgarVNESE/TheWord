function parseLandTypeKey(key) {
  // Check variant S/D FIRST before single letter check
  const variantMatch = key.match(/^MDSD_dat_([SD])$/);
  if (variantMatch) {
    return {
      pattern: 'numeric',
      letter: null,
      variant: variantMatch[1],
      suffix: '',
      fullBase: 'MDSD_dat'
    };
  }
  
  const variantNumberMatch = key.match(/^MDSD_dat_([SD])(\d+)$/);
  if (variantNumberMatch) {
    return {
      pattern: 'numeric',
      letter: null,
      variant: variantNumberMatch[1],
      suffix: variantNumberMatch[2],
      fullBase: `MDSD_dat${variantNumberMatch[2]}`
    };
  }
  
  const letterVariantMatch = key.match(/^MDSD_dat_([A-Z])_([SD])(\d*)$/);
  if (letterVariantMatch) {
    return {
      pattern: 'letter',
      letter: letterVariantMatch[1],
      variant: letterVariantMatch[2],
      suffix: letterVariantMatch[3] || '',
      fullBase: `MDSD_dat_${letterVariantMatch[1]}${letterVariantMatch[3] || ''}`
    };
  }
  
  const letterNumberMatch = key.match(/^MDSD_dat_([A-Z])(\d+)$/);
  if (letterNumberMatch) {
    const letter = letterNumberMatch[1];
    const suffix = letterNumberMatch[2];
    if (letter === 'S' || letter === 'D') return null;
    return {
      pattern: 'letter',
      letter: letter,
      variant: null,
      suffix: suffix,
      fullBase: `MDSD_dat_${letter}${suffix}`
    };
  }
  
  const letterMatch = key.match(/^MDSD_dat_([A-Z])$/);
  if (letterMatch) {
    const letter = letterMatch[1];
    if (letter === 'S' || letter === 'D') return null;
    return {
      pattern: 'letter',
      letter: letter,
      variant: null,
      suffix: '',
      fullBase: `MDSD_dat_${letter}`
    };
  }
  
  const numberMatch = key.match(/^MDSD_dat(\d+)$/);
  if (numberMatch) {
    return {
      pattern: 'numeric',
      letter: null,
      variant: null,
      suffix: numberMatch[1],
      fullBase: `MDSD_dat${numberMatch[1]}`
    };
  }
  
  if (key === 'MDSD_dat') {
    return {
      pattern: 'numeric',
      letter: null,
      variant: null,
      suffix: '',
      fullBase: 'MDSD_dat'
    };
  }
  
  return null;
}

function getLandTypeKeys(parsed) {
  const { pattern, letter, suffix } = parsed;
  if (pattern === 'letter') {
    const baseWithoutSuffix = `MDSD_dat_${letter}`;
    if (suffix) {
      return {
        baseKey: `${baseWithoutSuffix}${suffix}`,
        sKey: `${baseWithoutSuffix}_S${suffix}`,
        dKey: `${baseWithoutSuffix}_D${suffix}`
      };
    } else {
      return {
        baseKey: baseWithoutSuffix,
        sKey: `${baseWithoutSuffix}_S`,
        dKey: `${baseWithoutSuffix}_D`
      };
    }
  } else {
    return {
      baseKey: suffix ? `MDSD_dat${suffix}` : 'MDSD_dat',
      sKey: suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S',
      dKey: suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D'
    };
  }
}

function generateMissingVariants(data, field, fullBase) {
  const parsed = {
    pattern: field.pattern,
    letter: fullBase.match(/^MDSD_dat_([A-Z])/)?.[1] || null,
    suffix: field.suffix
  };
  
  const { baseKey, sKey, dKey } = getLandTypeKeys(parsed);
  const hasBase = field.base !== null;
  const hasS = field.S !== null;
  const hasD = field.D !== null;
  const count = (hasBase ? 1 : 0) + (hasS ? 1 : 0) + (hasD ? 1 : 0);
  
  if (count === 3) return;
  
  if (field.S && !field.base) {
    if (!data[baseKey]) {
      data[baseKey] = window.LandTypeHandlers?.convertLoaiDatStoBasic?.(field.S) || field.S.split(';').map(p => p.split('|')[0]).join(';');
    }
    // Check for both null/undefined AND empty string
    if ((!field.D || field.D === '') && !data[dKey]) {
      data[dKey] = window.LandTypeHandlers?.convertLoaiDatStoD?.(field.S) || field.S;
    }
  }
  else if (field.D && !field.base) {
    if (!data[baseKey]) {
      data[baseKey] = window.LandTypeHandlers?.convertLoaiDatDtoBasic?.(field.D) || field.D.split(';').map(p => p.split('|')[0]).join(';');
    }
    // Check for both null/undefined AND empty string
    if ((!field.S || field.S === '') && !data[sKey]) {
      data[sKey] = window.LandTypeHandlers?.convertLoaiDatDtoS?.(field.D) || field.D;
    }
  }
  else if (field.base && !field.S) {
    if (!data[sKey]) {
      data[sKey] = window.LandTypeHandlers?.convertLoaiDatBasicToS?.(field.base) || field.base;
    }
    // Check for both null/undefined AND empty string
    if ((!field.D || field.D === '') && !data[dKey]) {
      data[dKey] = window.LandTypeHandlers?.convertLoaiDatBasicToD?.(field.base) || field.base;
    }
  }
  if (!field.base && field.S && field.D && !data[baseKey]) {
    data[baseKey] = window.LandTypeHandlers?.convertLoaiDatStoBasic?.(field.S) || field.S.split(';').map(p => p.split('|')[0]).join(';');
  }
}

function processLandTypeFields(data) {
  const landTypeFields = {};
  Object.keys(data).forEach(key => {
    if (!key.startsWith('MDSD_dat')) return;
    const parsed = parseLandTypeKey(key);
    if (!parsed) return;
    const fullBase = parsed.fullBase;
    if (!landTypeFields[fullBase]) {
      landTypeFields[fullBase] = {
        base: null,
        S: null,
        D: null,
        suffix: parsed.suffix,
        pattern: parsed.pattern
      };
    }
    
    if (parsed.variant === 'S') {
      landTypeFields[fullBase].S = data[key];
    } else if (parsed.variant === 'D') {
      landTypeFields[fullBase].D = data[key];
    } else {
      landTypeFields[fullBase].base = data[key];
    }
  });
  
  Object.keys(landTypeFields).forEach(fullBase => {
    generateMissingVariants(data, landTypeFields[fullBase], fullBase);
  });
}

if (typeof window !== 'undefined') {
  window.LandTypeProcessor = {parseLandTypeKey, getLandTypeKeys, generateMissingVariants, processLandTypeFields};
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {parseLandTypeKey, getLandTypeKeys, generateMissingVariants, processLandTypeFields};
}