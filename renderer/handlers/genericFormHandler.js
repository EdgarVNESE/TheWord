function setupLandTypeSync() {return window.LandTypeHandlers?.setupLandTypeSync?.();}
function generateAllLandTypeFormats(...args) {return window.LandTypeHandlers?.generateAllLandTypeFormats?.(...args);}
function renderSingleSubgroup(...args){return window.SubgroupRenderer?.renderSingleSubgroup?.(...args); }
function renderReuseDataDropdown(...args){return window.SubgroupRenderer?.renderReuseDataDropdown?.(...args);}
function sortGenericFields(...args){return window.SubgroupRenderer?.sortGenericFields?.(...args);}
function renderGenericInputField(...args){return window.InputFields?.renderGenericInputField?.(...args);}
function renderDropdownOptions(...args){return window.InputFields?.renderDropdownOptions?.(...args);}
function fillFormWithMenData(...args){return window.DataFiller?.fillFormWithMenData?.(...args);}

let idToPhGeneric = {};

function buildTemplateAwarePlaceholderMapping(config, allPlaceholders) {
  const templatePlaceholders = window.currentTemplate?.selectedFile?.placeholders || {};
  const subgroupToGroup = {};
  Object.keys(templatePlaceholders).forEach(groupKey => {
    const groupPlaceholders = templatePlaceholders[groupKey] || [];
    groupPlaceholders.forEach(subgroupId => {subgroupToGroup[subgroupId] = groupKey;});
  });
  
  const originalMapping = window.buildPlaceholderMapping(config, allPlaceholders);
  const correctedMapping = {};
  
  Object.keys(originalMapping).forEach(placeholder => {
    const def = originalMapping[placeholder];
    const subgroupId = def.subgroup;
    if (subgroupToGroup[subgroupId]) {
      correctedMapping[placeholder] = {...def, group: subgroupToGroup[subgroupId]};
    } else {
      correctedMapping[placeholder] = def;
    }
  });
  return correctedMapping;
}

async function renderGenericForm(placeholders, config, folderPath) {
  try {
    if (window.personDataService && !window.personDataService.labelsLoaded) {await window.personDataService.loadPeople();}
    
    const expandedPlaceholders = [];
    const nameTToRemove = new Set();
    const gtToRemove = new Set();
    const resolvedPlaceholders = placeholders.map(ph => {
    const match = ph.match(/^([A-Za-z_]+?)(\d*)$/);
    if (!match) return ph;
    const baseName = match[1];
    const suffix = match[2] || '';
    
    if (config.fieldSchemas) {
      for (const schema of Object.values(config.fieldSchemas)) {
        if (!schema.fields) continue;
        for (const field of schema.fields) {
          if (field.aliases === baseName) {
            return field.name + suffix;
          }
        }
      }
    }
    return ph;
  });
  
  resolvedPlaceholders.forEach(ph => {
    const nameTMatch = ph.match(/^NameT(\d+)$/);
    if (nameTMatch) {
      const number = nameTMatch[1];
      const namePlaceholder = `Name${number}`;
      
      if (resolvedPlaceholders.includes(namePlaceholder)) {
        nameTToRemove.add(ph);
      } else {
        if (!expandedPlaceholders.includes(namePlaceholder)) {
          expandedPlaceholders.push(namePlaceholder);
        }
        nameTToRemove.add(ph);
      }
    }
  });
  
  resolvedPlaceholders.forEach(ph => {
    const gtMatch = ph.match(/^gt(\d*)$/);
    if (gtMatch) {
      const suffix = gtMatch[1];
      const GTKey = suffix ? `GT${suffix}` : 'GT';
      if (!expandedPlaceholders.includes(GTKey)) {expandedPlaceholders.push(GTKey);}
    }
  });
  
  resolvedPlaceholders.forEach(ph => {if (!nameTToRemove.has(ph)) {expandedPlaceholders.push(ph);}});
  const baseFieldsFromTXT = window.processTXTPlaceholders(expandedPlaceholders, config);
  baseFieldsFromTXT.forEach(field => {if (!expandedPlaceholders.includes(field)) {expandedPlaceholders.push(field);}});
  const dependentFields = [];
  expandedPlaceholders.forEach(ph => {
    const match = ph.match(/^([A-Za-z_]+?)(\d*)$/);
    if (!match) return;
    const baseName = match[1];
    const suffix = match[2];
    if (config.fieldSchemas) {
      for (const schema of Object.values(config.fieldSchemas)) {
        if (!schema.fields) continue;
        const field = schema.fields.find(f => f.name === baseName || f.aliases === baseName);
        if (field && (field.type === 'compass' || field.type === 'currency' || field.type == 'land_type' || field.type === 'land_type_size')) {
          const textKey = `${ph}TXT`;
          if (!dependentFields.includes(textKey)) {dependentFields.push(textKey);}
          break;
        }
      }
    }
  });
  
  dependentFields.forEach(field => {if (!expandedPlaceholders.includes(field)) {expandedPlaceholders.push(field);}});
  const allPlaceholders = [...new Set([...expandedPlaceholders, ...placeholders])];
  const validPlaceholders = allPlaceholders.filter(ph => {
    const match = ph.match(/^([A-Za-z_]+?)(\d*)$/);
    if (!match) return true;
    const baseName = match[1];
    if (['Sex', 'NameT', 'Ngay_Full', 'gt'].includes(baseName)) {return true;}
    if (baseName.endsWith('TXT')) {
      const baseFieldName = baseName.slice(0, -3);
      if (config.fieldSchemas) {
        for (const schema of Object.values(config.fieldSchemas)) {
          if (!schema.fields) continue;
          const fieldExists = schema.fields.some(f => f.name === baseFieldName || f.aliases === baseFieldName);
          if (fieldExists) return true;
        }
      }
      return false;
    }
    
    if (config.fieldSchemas) {
      for (const schema of Object.values(config.fieldSchemas)) {
        if (!schema.fields) continue;
        const fieldExists = schema.fields.some(f => f.name === baseName || f.aliases === baseName);
        if (fieldExists) return true;
      }
    }
    return false;
  });
  
  const normalizedExpandedPlaceholders = [...new Set(validPlaceholders.map(placeholder => {
    const match = placeholder.match(/^([A-Za-z_]+?)(\d*)$/);
    if (!match) return placeholder;
    const baseName = match[1];
    const suffix = match[2] || '';
    if (config.fieldSchemas) {
      for (const schema of Object.values(config.fieldSchemas)) {
        if (!schema.fields) continue;
        for (const field of schema.fields) {
          if (field.aliases === baseName) {
            return field.name + suffix;
          }
        }
      }
    }
    return placeholder;
  }))];
  
  window.stateManager.setRenderParams({ placeholders: normalizedExpandedPlaceholders, config, folderPath });
  const phMapping = buildTemplateAwarePlaceholderMapping(config, allPlaceholders);
  const groupLabels = window.getGroupLabels(config);
  const subgroupLabels = window.getSubgroupLabels(config);
  const grouped = {};
  normalizedExpandedPlaceholders.forEach(ph => {
    const def = phMapping[ph];
    if (!def) {return;}
    const groupKey = def.group;
    const subKey = def.subgroup;
    if (!grouped[groupKey]) grouped[groupKey] = {};
    if (!grouped[groupKey][subKey]) grouped[groupKey][subKey] = [];
    grouped[groupKey][subKey].push({ ph, def });
  });
  
  const skipLandFields = getLandFieldsToSkip(normalizedExpandedPlaceholders);
  window.stateManager.setRenderDataStructures({ phMapping, grouped, groupLabels, subgroupLabels, skipLandFields });
  window.stateManager.resetReuse();
  window.stateManager.querySelectorAll('input[data-ph], select[data-ph], textarea[data-ph]').forEach(el => {el.value = '';});
  if (typeof window.cleanupAllEventListeners === 'function') {window.cleanupAllEventListeners();}
  const area = window.stateManager.getElement("formArea");
  area.innerHTML = "";
  window.stateManager.invalidateDOMCache();
  idToPhGeneric = {};
  window.idToPhGeneric = idToPhGeneric;

  if (!config || !config.groups) {return;}
  const groupOrder = config.groups.sort((a, b) => (a.order || 999) - (b.order || 999)).map(group => group.id);
  if (!window.defaultVisibleSubgroups) {window.defaultVisibleSubgroups = new Set();}
  if (!window.visibleSubgroups || window.visibleSubgroups.size === 0) {
    window.visibleSubgroups = new Set();
    const templatePlaceholders = window.currentTemplate?.selectedFile?.placeholders || {};
    if (config.fieldMappings) {
      config.fieldMappings.forEach(mapping => {
        if (mapping.subgroups && mapping.subgroups.length > 0) {
          const groupPlaceholders = templatePlaceholders[mapping.group] || [];
          mapping.subgroups.forEach((subgroup, index) => {
            const subgroupId = typeof subgroup === 'string' ? subgroup : subgroup.id;
            const hasExplicitVisible = typeof subgroup === 'object' && subgroup.hasOwnProperty('visible');          
            if (hasExplicitVisible && subgroup.visible === true) {
              window.visibleSubgroups.add(subgroupId);
              window.defaultVisibleSubgroups.add(subgroupId); 
            } else if (!hasExplicitVisible || subgroup.visible === false) {
              if (groupPlaceholders.length > 0 && groupPlaceholders.includes(subgroupId)) {
                const menPlaceholders = groupPlaceholders.filter(ph => ph.startsWith('MEN'));
                if (menPlaceholders.length > 0) {
                  const sortedMen = menPlaceholders.sort((a, b) => {
                    const numA = parseInt(a.replace('MEN', '')) || 0;
                    const numB = parseInt(b.replace('MEN', '')) || 0;
                    return numA - numB;
                  });
                  const firstMen = sortedMen[0];
                  if (subgroupId === firstMen) {
                    window.visibleSubgroups.add(subgroupId);
                    window.defaultVisibleSubgroups.add(subgroupId);
                  }
                } else {
                  const firstPlaceholderInTemplate = groupPlaceholders[0];
                  if (subgroupId === firstPlaceholderInTemplate) {
                    window.visibleSubgroups.add(subgroupId);
                    window.defaultVisibleSubgroups.add(subgroupId);
                  }
                }
              } else if (groupPlaceholders.length === 0) {
                if (index === 0) {
                  window.visibleSubgroups.add(subgroupId);
                  window.defaultVisibleSubgroups.add(subgroupId); 
                }
              }
            }
          });
        }
      });
    }
  } else {}
  
  const availableGroupsWithSubgroups = {};
  groupOrder.forEach(groupKey => {
    if (!grouped[groupKey]) return;
    
    const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
    const availableSubgroups = groupMapping && groupMapping.subgroups ? groupMapping.subgroups.filter(sg => {
      const subId = typeof sg === 'string' ? sg : sg.id;
      const subIndex = groupMapping.subgroups.findIndex(s => {const sId = typeof s === 'string' ? s : s.id; return sId === subId;});
      const suffix = groupMapping.suffixes && groupMapping.suffixes[subIndex] ? groupMapping.suffixes[subIndex] : '';
      const hasPlaceholder = Object.keys(phMapping).some(ph => {
        const phDef = phMapping[ph];
        if (!phDef) return false;
        if (phDef.group !== groupKey) return false;
        if (suffix && suffix !== '') {
          const match = ph.match(/^([A-Za-z_]+?)(\d+)$/);
          if (match) {
            const phSuffix = match[2];
            if (phSuffix === String(suffix) && phDef.subgroup === subId) {return true;}
          }
          return false;
        } else {
          const hasNumericSuffix = /\d+$/.test(ph);
          if (!hasNumericSuffix && phDef.subgroup === subId) {return true;}
          return false;
        }
      });
      return hasPlaceholder;
    }) : [];
    
    if (availableSubgroups.length > 0) {
      availableGroupsWithSubgroups[groupKey] = availableSubgroups;
    }
  });

  if (!window.enabledGroups || window.enabledGroups === null) {window.enabledGroups = new Set(Object.keys(availableGroupsWithSubgroups));}
  const visibleGroups = Object.keys(availableGroupsWithSubgroups).filter(groupKey => window.enabledGroups.has(groupKey));
  const taskbarHtml = `
    <div class="form-taskbar">
      ${visibleGroups.map((groupKey, index) => {
        return `<button class="taskbar-btn ${index === 0 ? 'active' : ''}" data-section="${groupKey}" title="Double-click để ẩn group này">
          ${groupLabels[groupKey] || groupKey}
        </button>`;
      }).join('')}
    </div>
  `;
  
  area.insertAdjacentHTML('beforeend', taskbarHtml);
  const footerActions = window.stateManager.querySelector('.footer-actions');
  const groupSources = {};
  if (config.fieldMappings) {
    config.fieldMappings.forEach(mapping => {if (mapping.source === "localStorage") {groupSources[mapping.group] = "localStorage";}});
  }

  for (let index = 0; index < groupOrder.length; index++) {
    const groupKey = groupOrder[index];
    if (!grouped[groupKey]) continue;
    
    const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
    const availableSubgroups = groupMapping && groupMapping.subgroups ? groupMapping.subgroups.filter(sg => {
      const subId = typeof sg === 'string' ? sg : sg.id;
      const subIndex = groupMapping.subgroups.findIndex(s => {const sId = typeof s === 'string' ? s : s.id; return sId === subId;});
      const suffix = groupMapping.suffixes && groupMapping.suffixes[subIndex] ? groupMapping.suffixes[subIndex] : '';
      const hasPlaceholder = Object.keys(phMapping).some(ph => {
        const phDef = phMapping[ph];
        if (!phDef) return false;
        if (phDef.group !== groupKey) return false;
        if (suffix && suffix !== '') {
          const match = ph.match(/^([A-Za-z_]+?)(\d+)$/);
          if (match) {
            const phSuffix = match[2];
            if (phSuffix === String(suffix) && phDef.subgroup === subId) {return true;}
          }
          return false;
        } else {
          const hasNumericSuffix = /\d+$/.test(ph);
          if (!hasNumericSuffix && phDef.subgroup === subId) {return true;}
          return false;
        }
      });
      return hasPlaceholder;
    }) : [];
    
    if (availableSubgroups.length === 0 || !window.enabledGroups.has(groupKey)) {continue;}
    
    const visibleGroupIndex = visibleGroups.indexOf(groupKey);
    const sectionDiv = document.createElement("div");
    sectionDiv.className = `form-section ${visibleGroupIndex === 0 ? 'active' : ''}`;
    sectionDiv.id = `section-${groupKey}`;
    const groupDiv = document.createElement("div");
    groupDiv.className = "form-group";
    
    const hiddenSubgroups = availableSubgroups.filter(sg => {
      const subId = typeof sg === 'string' ? sg : sg.id;
      return !window.visibleSubgroups.has(subId);
    });

    if (groupSources[groupKey] === "localStorage") {
      let suffix = '';
      if (config.fieldMappings) {
        const mapping = config.fieldMappings.find(m => m.group === groupKey && m.source === "localStorage");
        if (mapping && mapping.suffixes && mapping.suffixes.length > 0) {suffix = mapping.suffixes[0];}
      }
      const savedPeople = window.loadSavedPeople ? await window.loadSavedPeople() : [];
      const buttonsHtml = `
        <div class="form-subgroup">
          <h4>Chọn người từ danh sách đã lưu</h4>
          <div class="field-wrapper">
            <div class="person-buttons" id="person-buttons-${groupKey}" data-group="${groupKey}" data-suffix="${suffix}">
              ${savedPeople.map(person => `
                <button type="button" class="person-btn" data-person-id="${person.id}" data-group="${groupKey}" onmouseover="this.style.borderColor='#4CAF50'" onmouseout="if(!this.classList.contains('active')) this.style.borderColor='#ddd'">
                  ${person.name}
                </button>
              `).join('')}
            </div>
          </div>
          <div id="preview-${groupKey}" class="person-preview-box" style="display: none;">
            <h5 class="person-preview-title">Thông tin đã chọn:</h5>
            <div id="preview-content-${groupKey}" class="person-preview-content"></div>
          </div>
        </div>
      `;
      groupDiv.innerHTML += buttonsHtml;
    } else {
      const allSubgroups = groupMapping && groupMapping.subgroups ? groupMapping.subgroups : [];
      const subgroupKeys = allSubgroups.map(sg => typeof sg === 'string' ? sg : sg.id);
      const templatePlaceholders = window.currentTemplate?.selectedFile?.placeholders || {};
      const groupPlaceholders = templatePlaceholders[groupKey] || [];
      subgroupKeys.forEach(subKey => {
        if (!window.visibleSubgroups.has(subKey)) return;
        if (groupPlaceholders.length > 0 && !groupPlaceholders.includes(subKey)) return;
        const subgroupDiv = window.SubgroupRenderer.renderSingleSubgroup(groupKey, subKey, config, phMapping, grouped, groupLabels, subgroupLabels);
        groupDiv.appendChild(subgroupDiv);
      });
    } 
    sectionDiv.appendChild(groupDiv);
    area.appendChild(sectionDiv);
  } 

  const addButtons = window.stateManager.querySelectorAll('.add-subgroup-btn');
  addButtons.forEach(btn => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) {btn.removeEventListener('click', oldHandler);}
    const handler = async () => {
      const groupKey = btn.dataset.group;
      const renderParams = window.stateManager.getRenderParams();
      const renderData = window.stateManager.getRenderDataStructures();
      if (!renderParams || !renderData) {return;}
      const { config } = renderParams;
      const { phMapping, grouped, groupLabels, subgroupLabels } = renderData;
      const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
      if (groupMapping && groupMapping.subgroups) {
        const availableSubgroups = groupMapping.subgroups.filter(sg => {
          const subId = typeof sg === 'string' ? sg : sg.id;
          const subIndex = groupMapping.subgroups.findIndex(s => {const sId = typeof s === 'string' ? s : s.id; return sId === subId;});
          const suffix = groupMapping.suffixes && groupMapping.suffixes[subIndex] ? groupMapping.suffixes[subIndex] : '';
          const hasPlaceholder = Object.keys(phMapping).some(ph => {
            const phDef = phMapping[ph];
            if (!phDef) return false;
            if (phDef.group !== groupKey) return false;
            if (suffix && suffix !== '') {
              const match = ph.match(/^([A-Za-z_]+?)(\d+)$/);
              if (match) {
                const phSuffix = match[2];
                return phSuffix === String(suffix) && phDef.subgroup === subId;
              }
              return false;
            } else {
              const hasNumericSuffix = /\d+$/.test(ph);
              if (!hasNumericSuffix && phDef.subgroup === subId) {return true;}
              return false;
            }
          });
          return hasPlaceholder;
        });
        
        const nextHidden = availableSubgroups.find(sg => {
          const subId = typeof sg === 'string' ? sg : sg.id;
          return !window.visibleSubgroups.has(subId);
        });
        
        if (nextHidden) {
          const subgroupId = typeof nextHidden === 'string' ? nextHidden : nextHidden.id;
          window.visibleSubgroups.add(subgroupId);
          const newSubgroupDiv = renderSingleSubgroup(groupKey, subgroupId, config, phMapping, grouped, groupLabels, subgroupLabels);
          const sectionDiv = window.stateManager.querySelector(`#section-${groupKey}`);
          if (sectionDiv) {
            const groupDiv = sectionDiv.querySelector('.form-group');
            if (groupDiv) {
              groupDiv.appendChild(newSubgroupDiv);
              const remainingHidden = availableSubgroups.filter(sg => {const subId = typeof sg === 'string' ? sg : sg.id; return !window.visibleSubgroups.has(subId);});
              if (remainingHidden.length === 0) {btn.style.display = 'none';}
              setTimeout(() => {
                const removeBtn = newSubgroupDiv.querySelector('.remove-subgroup-btn');
                if (removeBtn) {
                  removeBtn.addEventListener('click', async () => {
                    const subgroupIdToRemove = removeBtn.dataset.subgroup;
                    const subgroupLabel = removeBtn.getAttribute('title')?.replace('Xóa ', '') || subgroupIdToRemove;
                    const confirmed = await new Promise((resolve) => {
                      showConfirm(
                        `Bạn có chắc muốn xóa "${subgroupLabel}"?\n\nDữ liệu đã nhập sẽ bị xóa.`,
                        () => resolve(true),
                        () => resolve(false)
                      );
                    });
                    if (!confirmed) return;   
                    window.visibleSubgroups.delete(subgroupIdToRemove);
                    groupDiv.removeChild(newSubgroupDiv);
                    btn.style.display = '';
                  });
                }
                setupReuseDataListeners();
                setupInlineAddButtonListeners();
                if (typeof window.reSetupAllInputs === 'function') {window.reSetupAllInputs();}
                setupLandTypeSync();
              }, 50);
              setTimeout(() => {newSubgroupDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });}, 100);
            }
          }
        }
      }
    };
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
  });

  setupInlineAddButtonListeners();
  const removeButtons = window.stateManager.querySelectorAll('.remove-subgroup-btn');
  removeButtons.forEach(btn => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) {btn.removeEventListener('click', oldHandler);}
    const handler = async () => {
      const groupKey = btn.dataset.group;
      const subgroupId = btn.dataset.subgroup;
      if (!subgroupId) {return;}
      const subgroupLabel = btn.getAttribute('title')?.replace('Xóa ', '') || subgroupId;
      const confirmed = await new Promise((resolve) => {
        showConfirm(
          `Bạn có chắc muốn xóa "${subgroupLabel}"?\n\nDữ liệu sẽ bị xóa.`,
          () => resolve(true),
          () => resolve(false)
        );
      });
      if (!confirmed) return;
      window.visibleSubgroups.delete(subgroupId);
      const subgroupElement = window.stateManager.querySelector(`[data-subgroup-id="${subgroupId}"]`);
      if (subgroupElement && subgroupElement.parentNode) {
        subgroupElement.parentNode.removeChild(subgroupElement);
      } else {}
    };
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
  });

  window.stateManager.querySelectorAll('.taskbar-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetSection = btn.dataset.section;
      window.stateManager.querySelectorAll('.taskbar-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');  
      window.stateManager.querySelectorAll('.form-section').forEach(section => {
        if (section.id === `section-${targetSection}`) {
          section.classList.add('active');
        } else {
          section.classList.remove('active');
        }
      });
      setupReuseDataListeners();
    });

    // Debounce để tránh spam double-click
    let hideGroupTimeout;
    btn.addEventListener('dblclick', async () => {
      clearTimeout(hideGroupTimeout);
      hideGroupTimeout = setTimeout(async () => {
        const groupKey = btn.dataset.section;
        const groupLabel = btn.textContent.trim();
        
        const confirmed = await new Promise((resolve) => {
          showConfirm(
            `Bạn có chắc muốn ẩn group "${groupLabel}"?\n\nDữ liệu của group này sẽ không được validate và có thể để trống khi xuất Word.`,
            () => resolve(true),
            () => resolve(false)
          );
        });
        
        if (confirmed) {
          // Save current form data before re-rendering (only visible fields for performance)
          const currentFormData = {};
          const visibleInputs = document.querySelectorAll('.form-section.active [data-ph]');
          visibleInputs.forEach(el => {
            const ph = el.getAttribute('data-ph');
            if (!ph) return;
            
            const fieldType = el.getAttribute('data-type');
            
            // Skip complex fields during save (will be handled separately)
            if (fieldType === 'htsd_custom' || fieldType === 'land_type_detail' || 
                fieldType === 'land_type_size' || fieldType === 'land_type' || 
                fieldType === 'land_price_ref') {
              return;
            }
            
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
              currentFormData[ph] = el.value;
            } else if (el.tagName === 'SELECT') {
              currentFormData[ph] = el.value;
            }
          });
          
          // Also collect complex fields data
          const complexFieldsData = window.collectGenericFormData ? window.collectGenericFormData() : {};
          
          window.enabledGroups.delete(groupKey);
          await renderGenericForm(placeholders, config, folderPath);
          
          // Restore form data after re-rendering with requestAnimationFrame for better performance
          requestAnimationFrame(() => {
            setTimeout(() => {
              if (Object.keys(currentFormData).length > 0) {
                // Batch DOM updates
                const updates = [];
                
                Object.keys(currentFormData).forEach(ph => {
                  const element = document.querySelector(`[data-ph="${ph}"]`);
                  if (!element) return;
                  
                  const fieldType = element.getAttribute('data-type');
                  const value = currentFormData[ph];
                  
                  if (!value) return; // Skip empty values
                  
                  // Handle multi-date fields
                  if (fieldType === 'multi-date') {
                    updates.push(() => {
                      element.value = value;
                      const containerId = `${element.id}_container`;
                      if (window.setupMultiDateField) {
                        window.setupMultiDateField(containerId, element.id, ph);
                      }
                    });
                    return;
                  }
                  
                  // Handle address fields
                  if (ph.includes('Address') && typeof value === 'string') {
                    updates.push(() => {
                      if (window.DataFiller && window.DataFiller.fillAddressField) {
                        window.DataFiller.fillAddressField(ph, value);
                      }
                    });
                    return;
                  }
                  
                  // Handle regular fields
                  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') {
                    updates.push(() => {
                      element.value = value;
                      
                      // Trigger flatpickr update for date fields
                      if (element._flatpickr && value) {
                        const dateMatch = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
                        if (dateMatch) {
                          const [, day, month, year] = dateMatch;
                          const date = new Date(year, parseInt(month) - 1, day);
                          element._flatpickr.setDate(date, false);
                        }
                      }
                      
                      // Trigger events
                      element.dispatchEvent(new Event('input', { bubbles: true }));
                      element.dispatchEvent(new Event('change', { bubbles: true }));
                    });
                  }
                });
                
                // Execute all updates in batch
                updates.forEach(update => update());
                
                // Restore complex fields after basic restore (with delay)
                setTimeout(() => {
                  if (window.LandTypeHandlers && window.LandTypeHandlers.fillLandTypeFields) {
                    window.LandTypeHandlers.fillLandTypeFields(complexFieldsData, '');
                  }
                  if (window.fillHTSDField) {
                    window.fillHTSDField(complexFieldsData, '');
                  }
                  if (window.fillLandPriceRefFields) {
                    window.fillLandPriceRefFields(complexFieldsData, '');
                  }
                }, 50);
              }
            }, 100);
          });
        }
      }, 200); // 200ms debounce
    });
  });

  requestAnimationFrame(() => {
    setTimeout(() => {
      if (typeof window.setupFormEventListeners === 'function') {window.setupFormEventListeners();}
      if (typeof window.reSetupAllInputs === 'function') {window.reSetupAllInputs();}
      setupLandTypeSync();
      setupPersonSelectionListeners(groupSources, grouped);
      setupReuseDataListeners();
      if (window.dataSuggestion && window.dataSuggestion.setupAllSuggestions) {window.dataSuggestion.setupAllSuggestions();}
    }, 100); 
  });
  } catch (error) {
    console.error('[Form] Error in renderGenericForm:', error);
    const area = window.stateManager.getElement("formArea");
    if (area) {
      area.innerHTML = `
        <div style="padding: 20px; color: #dc3545;">
          <h3>⚠️ Lỗi khi tải form</h3>
          <p><strong>Lỗi:</strong> ${error.message}</p>
          <p><strong>Gợi ý:</strong> Kiểm tra file Word có thể bị lỗi định dạng placeholder. Mở file Word và kiểm tra các placeholder {{...}} có bị tách rời không.</p>
          <details style="margin-top: 10px;">
            <summary style="cursor: pointer;">Chi tiết lỗi</summary>
            <pre style="background: #f5f5f5; padding: 10px; margin-top: 10px; overflow: auto;">${error.stack}</pre>
          </details>
        </div>
      `;
    }
    throw error;
  }
}

function getLandFieldsToSkip(allPlaceholders) {
  const skipFields = new Set();
  const suffixes = new Set(['']);
  
  allPlaceholders.forEach(ph => {
    // Pattern 1: MDSD_dat2, MDSD_dat_S2, MDSD_dat_D2 (numeric suffix)
    const numericMatch = ph.match(/^MDSD_dat(_[SD])?(\d+)$/);
    if (numericMatch && numericMatch[2]) {
      suffixes.add(numericMatch[2]);
    }
    
    // Pattern 2a: MDSD_dat_M2 (letter + number, basic field)
    const letterNumberBasicMatch = ph.match(/^MDSD_dat_([A-Z])(\d+)$/);
    if (letterNumberBasicMatch) {
      const letter = letterNumberBasicMatch[1];
      const number = letterNumberBasicMatch[2];
      suffixes.add(`_${letter}${number}`);
    }
    
    // Pattern 2b: MDSD_dat_M_S2, MDSD_dat_M_D2 (letter + _S/_D + number)
    const letterNumberSizeDetailMatch = ph.match(/^MDSD_dat_([A-Z])_([SD])(\d+)$/);
    if (letterNumberSizeDetailMatch) {
      const letter = letterNumberSizeDetailMatch[1];
      const number = letterNumberSizeDetailMatch[3];
      suffixes.add(`_${letter}${number}`);
    }
    
    // Pattern 3a: MDSD_dat_M (letter suffix only, basic field)
    const letterOnlyBasicMatch = ph.match(/^MDSD_dat_([A-Z])$/);
    if (letterOnlyBasicMatch) {
      const letter = letterOnlyBasicMatch[1];
      suffixes.add(`_${letter}`);
    }
    
    // Pattern 3b: MDSD_dat_M_S, MDSD_dat_M_D (letter + _S/_D)
    const letterOnlySizeDetailMatch = ph.match(/^MDSD_dat_([A-Z])_([SD])$/);
    if (letterOnlySizeDetailMatch) {
      const letter = letterOnlySizeDetailMatch[1];
      suffixes.add(`_${letter}`);
    }
  });
  
  suffixes.forEach(suffix => {
    let loaiDatKey, loaiDatSKey, loaiDatDKey;
    
    if (suffix.startsWith('_')) {
      // Letter suffix: _M, _C, _M2, _C2, etc.
      const match = suffix.match(/^_([A-Z])(\d*)$/);
      if (match) {
        const letter = match[1];
        const number = match[2];
        loaiDatKey = `MDSD_dat_${letter}${number}`;
        loaiDatSKey = `MDSD_dat_${letter}_S${number}`;
        loaiDatDKey = `MDSD_dat_${letter}_D${number}`;
      } else {
        // Fallback for unexpected patterns
        loaiDatKey = `MDSD_dat${suffix}`;
        loaiDatSKey = `MDSD_dat${suffix}_S`;
        loaiDatDKey = `MDSD_dat${suffix}_D`;
      }
    } else {
      // Numeric or empty suffix
      loaiDatKey = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
      loaiDatSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      loaiDatDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    }
    
    const hasLoaiDatD = allPlaceholders.some(ph => ph === loaiDatDKey);
    const hasLoaiDatS = allPlaceholders.some(ph => ph === loaiDatSKey);
    const hasLoaiDat = allPlaceholders.some(ph => ph === loaiDatKey);
    
    // Priority: Detail > Size > Basic
    // If Detail exists, hide Size and Basic
    // If Size exists (but no Detail), hide Basic
    if (hasLoaiDatD) {
      if (hasLoaiDatS) {
        skipFields.add(loaiDatSKey);
      }
      if (hasLoaiDat) {
        skipFields.add(loaiDatKey);
      }
    } else if (hasLoaiDatS) {
      if (hasLoaiDat) {
        skipFields.add(loaiDatKey);
      }
    }
  });
  
  return skipFields;
}

function handlePersonButtonClick(clickedButton, allButtons, groupKey) {
  const personId = clickedButton.getAttribute('data-person-id');
  const previewDiv = document.getElementById(`preview-${groupKey}`);
  const previewContent = document.getElementById(`preview-content-${groupKey}`);
  
  allButtons.forEach(btn => {
    btn.classList.remove('active');
    btn.style.fontWeight = 'normal';
    btn.style.borderColor = '#ddd';
    btn.style.background = 'white';
    btn.style.color = '#333';
  });
  clickedButton.classList.add('active');
  clickedButton.style.fontWeight = 'bold';
  clickedButton.style.borderColor = '#4CAF50';
  clickedButton.style.background = '#4CAF50';
  clickedButton.style.color = 'white';
  
  window.stateManager.addReusedGroup(`localStorage:${groupKey}`);
  const person = window.getPersonById ? window.getPersonById(personId) : null;
  if (!person) {
    if (previewDiv) previewDiv.style.display = 'none';
    return;
  }
  
  let html = `<p style="margin-bottom: 10px; font-size: 16px;"><strong>📋 ${person.name}</strong></p>`;
  html += '<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;">';
  Object.keys(person.data).forEach(key => {
    const value = person.data[key];
    if (value) {
      const label = window.personDataService ? window.personDataService.getLabel(key) : key;
      html += `<div class="person-data-field"><strong>${label}:</strong> ${value}</div>`;
    }
  });
  
  html += '</div>';
  if (previewContent) previewContent.innerHTML = html;
  if (previewDiv) previewDiv.style.display = 'block';
}

function setupPersonButtonListeners(groupKey) {
  const buttonsContainer = document.getElementById(`person-buttons-${groupKey}`);
  if (!buttonsContainer) return;
  const buttons = buttonsContainer.querySelectorAll('.person-btn');
  buttons.forEach(button => {button.addEventListener('click', (e) => {handlePersonButtonClick(e.currentTarget, buttons, groupKey);});});
}

async function refreshPersonButtons(groupKey) {
  if (typeof window.savedPeopleCache !== 'undefined') {window.savedPeopleCache = null;}
  const savedPeople = window.loadSavedPeople ? await window.loadSavedPeople() : [];
  const buttonsContainer = document.getElementById(`person-buttons-${groupKey}`);
  if (!buttonsContainer) return;
  
  buttonsContainer.innerHTML = savedPeople.map(person => `
    <button type="button" class="person-btn" data-person-id="${person.id}" data-group="${groupKey}" onmouseover="this.style.borderColor='#4CAF50'" onmouseout="if(!this.classList.contains('active')) this.style.borderColor='#ddd'">
      ${person.name}
    </button>
  `).join('');
  setupPersonButtonListeners(groupKey);
}

function setupPersonSelectionListeners(groupSources, grouped) {
  Object.keys(groupSources).forEach(groupKey => {
    if (groupSources[groupKey] !== "localStorage") return;
    setupPersonButtonListeners(groupKey);
  });
}

if (typeof window !== 'undefined') { window.refreshPersonButtons = refreshPersonButtons;}

function setupReuseDataListeners() {
  if (window._reuseDataClickHandler) {document.removeEventListener('click', window._reuseDataClickHandler);}
  const activeSection = document.querySelector('.form-section.active');
  if (!activeSection) return;
  const triggers = activeSection.querySelectorAll('.reuse-dropdown-trigger');
  triggers.forEach(trigger => {
    const oldHandler = trigger._clickHandler;
    if (oldHandler) {trigger.removeEventListener('click', oldHandler);}
    const handler = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const dropdownId = trigger.getAttribute('data-dropdown-id');
      const menu = document.getElementById(dropdownId);
      if (!menu) return;
      document.querySelectorAll('.reuse-dropdown-menu').forEach(m => {if (m.id !== dropdownId) {m.style.display = 'none';}});
      const isVisible = menu.style.display === 'block';
      menu.style.display = isVisible ? 'none' : 'block';
    };
    trigger._clickHandler = handler;
    trigger.addEventListener('click', handler);
  });
  
  window._reuseDataClickHandler = (e) => {
    if (!e.target.closest('.custom-reuse-dropdown')) {
      document.querySelectorAll('.reuse-dropdown-menu').forEach(menu => {menu.style.display = 'none';});
    }
  };
  document.addEventListener('click', window._reuseDataClickHandler);
  const options = activeSection.querySelectorAll('.reuse-option');
  options.forEach(option => {
    const oldHandler = option._clickHandler;
    if (oldHandler) {option.removeEventListener('click', oldHandler);}
    const handler = (e) => {
      e.stopPropagation();
      const value = option.getAttribute('data-value');
      const menu = option.closest('.reuse-dropdown-menu');
      const trigger = menu.previousElementSibling;
      const selectedText = trigger.querySelector('.selected-text');
      const targetGroup = menu.getAttribute('data-target-group');
      const targetSubgroup = menu.getAttribute('data-target-subgroup');
      const targetSuffix = menu.getAttribute('data-target-suffix');
      selectedText.textContent = option.querySelector('span').textContent;
      menu.style.display = 'none';
      if (!value) {
        window.stateManager.setFormDataReused(false);
        return;
      }
      const [fileName, sourceGroupKey] = value.split('|');
      if (!fileName || !sourceGroupKey) { return;}
      const allData = window.sessionStorageManager.getAllSessionData();
      const rawData = allData?.[sourceGroupKey];
      let actualFileName = fileName;
      let actualSourceGroupKey = sourceGroupKey;
      if (rawData && rawData.fromProfile && rawData.sourceGroup) {
        actualFileName = rawData.fromProfile;
        actualSourceGroupKey = rawData.sourceGroup;
      }
      const sourceData = window.sessionStorageManager.getMenGroupData(fileName, sourceGroupKey);
      if (!sourceData) {return;}
      window.stateManager.addReusedGroup(targetSubgroup);
      window.stateManager.setReusedGroupSource(targetSubgroup, {
        sourceFileName: actualFileName,
        sourceGroupKey: actualSourceGroupKey,
        sourceData: sourceData
      });
      if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
      window.subgroupToSavedGroupKeyMap.set(targetSubgroup, sourceGroupKey);
      fillFormWithMenData(sourceData, targetSuffix);
    };
    option._clickHandler = handler;
    option.addEventListener('click', handler);
  });

  const deleteButtons = activeSection.querySelectorAll('.delete-reuse-btn');
  deleteButtons.forEach(btn => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) {btn.removeEventListener('click', oldHandler);}
    const handler = async (e) => {
      e.stopPropagation();
      e.preventDefault();
      const fileName = btn.getAttribute('data-file-name');
      const groupKey = btn.getAttribute('data-group-key');
      const confirmed = await new Promise((resolve) => {
        showConfirm(
          'Xóa dữ liệu này khỏi danh sách tái sử dụng?',
          () => resolve(true),
          () => resolve(false)
        );
      });
      if (!confirmed) return;
      
      const currentFormData = collectGenericFormData();
      const savedReusedGroups = new Set(window.stateManager.getReusedGroups());
      const savedReusedGroupSources = new Map(window.stateManager.getReusedGroupSources());
      if (window.sessionStorageManager && window.profileManager) {
        const allData = window.sessionStorageManager.getAllSessionData();
        if (allData && allData[groupKey]) {
          delete allData[groupKey];
          const selectedProfileId = window.profileManager.getSelectedProfileId();
          if (selectedProfileId) {window.profileManager.saveToProfile(selectedProfileId, allData);}
        }
      }
      
      const renderParams = window.stateManager.getRenderParams();
      if (renderParams) {
        const { placeholders, config, folderPath } = renderParams;
        await renderGenericForm(placeholders, config, folderPath);
        savedReusedGroups.forEach(groupKey => {window.stateManager.addReusedGroup(groupKey);});
        savedReusedGroupSources.forEach((sourceInfo, groupKey) => {window.stateManager.setReusedGroupSource(groupKey, sourceInfo);});
        setTimeout(() => {
          Object.keys(currentFormData).forEach(ph => {
            const value = currentFormData[ph];
            if (ph.includes('Address') && typeof value === 'string' && value.trim()) {
              if (window.DataFiller && window.DataFiller.fillAddressField) {window.DataFiller.fillAddressField(ph, value);}
              return;
            }
            const input = document.querySelector(`[data-ph="${ph}"]`);
            if (input) {
              const fieldType = input.getAttribute('data-type');
              if (fieldType === 'land_type_size' || fieldType === 'land_type_detail') {
                if (window.LandTypeHandlers && window.LandTypeHandlers.fillLandTypeFields) {
                  const tempData = {};
                  const baseFieldName = ph.replace(/\d+$/, '');
                  const suffix = ph.replace(baseFieldName, '');
                  tempData[baseFieldName] = value;
                  window.LandTypeHandlers.fillLandTypeFields(tempData, suffix);
                }
                return;
              }
              
              if (typeof value === 'object' && value.value !== undefined) {
                input.value = value.value;
                if (value.printMode) {
                  const htsdContainer = input.closest('[data-field-type="htsd_custom"]');
                  if (htsdContainer) {
                    const loai1Btn = htsdContainer.querySelector('.htsd-toggle-loai1');
                    const loai2Btn = htsdContainer.querySelector('.htsd-toggle-loai2');
                    if (loai1Btn) loai1Btn.classList.remove('active');
                    if (loai2Btn) loai2Btn.classList.remove('active');
                    if (value.printMode === 'loai1' && loai1Btn) {
                      loai1Btn.classList.add('active');
                    } else if (value.printMode === 'loai2' && loai2Btn) {
                      loai2Btn.classList.add('active');
                    } else if (value.printMode === 'both') {
                      if (loai1Btn) loai1Btn.classList.add('active');
                      if (loai2Btn) loai2Btn.classList.add('active');
                    }
                  }
                }
              } else {input.value = value;}
              input.dispatchEvent(new Event('input', { bubbles: true }));
              input.dispatchEvent(new Event('change', { bubbles: true }));
            }
          });
        }, 200);
      }
      showSuccess('Đã xóa dữ liệu');
    };
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
  });
}

function setupInlineAddButtonListeners() {
  const inlineAddButtons = window.stateManager.querySelectorAll('.add-subgroup-btn-inline');
  inlineAddButtons.forEach(btn => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) {btn.removeEventListener('click', oldHandler);}
    
    const handler = async () => {
      const groupKey = btn.dataset.group;
      const currentSubgroup = btn.dataset.subgroup;
      const renderParams = window.stateManager.getRenderParams();
      const renderData = window.stateManager.getRenderDataStructures();
      if (!renderParams || !renderData) {return;}
      const { config } = renderParams;
      const { phMapping, grouped, groupLabels, subgroupLabels } = renderData;
      const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
      
      if (groupMapping && groupMapping.subgroups) {
        const availableSubgroups = groupMapping.subgroups.filter(sg => {
          const subId = typeof sg === 'string' ? sg : sg.id;
          const subIndex = groupMapping.subgroups.findIndex(s => {
            const sId = typeof s === 'string' ? s : s.id;
            return sId === subId;
          });
          const suffix = groupMapping.suffixes && groupMapping.suffixes[subIndex] ? groupMapping.suffixes[subIndex] : '';
          const hasPlaceholder = Object.keys(phMapping).some(ph => {
            const phDef = phMapping[ph];
            if (!phDef) return false;
            if (phDef.group !== groupKey) return false;
            if (suffix && suffix !== '') {
              const match = ph.match(/^([A-Za-z_]+?)(\d+)$/);
              if (match) {
                const phSuffix = match[2];
                return phSuffix === String(suffix) && phDef.subgroup === subId;
              }
              return false;
            } else {
              const hasNumericSuffix = /\d+$/.test(ph);
              if (!hasNumericSuffix && phDef.subgroup === subId) {return true;}
              return false;
            }
          });
          return hasPlaceholder;
        });
        
        const nextHidden = availableSubgroups.find(sg => {
          const subId = typeof sg === 'string' ? sg : sg.id;
          return !window.visibleSubgroups.has(subId);
        });
        
        if (nextHidden) {
          const subgroupId = typeof nextHidden === 'string' ? nextHidden : nextHidden.id;
          window.visibleSubgroups.add(subgroupId);
          const newSubgroupDiv = renderSingleSubgroup(groupKey, subgroupId, config, phMapping, grouped, groupLabels, subgroupLabels);
          const sectionDiv = window.stateManager.querySelector(`#section-${groupKey}`);
          if (sectionDiv) {
            const groupDiv = sectionDiv.querySelector('.form-group');
            if (groupDiv) {
              groupDiv.appendChild(newSubgroupDiv);
              btn.style.display = 'none';
              setTimeout(() => {
                const removeBtn = newSubgroupDiv.querySelector('.remove-subgroup-btn');
                if (removeBtn) {
                  removeBtn.addEventListener('click', async () => {
                    const subgroupIdToRemove = removeBtn.dataset.subgroup;
                    const subgroupLabel = removeBtn.getAttribute('title')?.replace('Xóa ', '') || subgroupIdToRemove;
                    const confirmed = await new Promise((resolve) => {
                      showConfirm(
                        `Bạn có chắc muốn xóa "${subgroupLabel}"?\n\nDữ liệu đã nhập sẽ bị xóa.`,
                        () => resolve(true),
                        () => resolve(false)
                      );
                    });
                    if (!confirmed) return;   
                    window.visibleSubgroups.delete(subgroupIdToRemove);
                    groupDiv.removeChild(newSubgroupDiv);
                    const remainingHidden = availableSubgroups.filter(sg => {
                      const subId = typeof sg === 'string' ? sg : sg.id;
                      return !window.visibleSubgroups.has(subId);
                    });
                    if (remainingHidden.length > 0) {
                      const visibleSubgroupsInGroup = availableSubgroups.filter(sg => {
                        const subId = typeof sg === 'string' ? sg : sg.id;
                        return window.visibleSubgroups.has(subId);
                      });
                      if (visibleSubgroupsInGroup.length > 0) {
                        const lastVisible = visibleSubgroupsInGroup[visibleSubgroupsInGroup.length - 1];
                        const lastVisibleId = typeof lastVisible === 'string' ? lastVisible : lastVisible.id;
                        const lastVisibleSubgroup = window.stateManager.querySelector(`[data-subgroup-id="${lastVisibleId}"]`);
                        if (lastVisibleSubgroup) {
                          const addBtn = lastVisibleSubgroup.querySelector('.add-subgroup-btn-inline');
                          if (addBtn) {addBtn.style.display = '';}
                        }
                      }
                    }
                  });
                }
                setupReuseDataListeners();
                setupInlineAddButtonListeners();
                if (typeof window.reSetupAllInputs === 'function') {window.reSetupAllInputs();}
                setupLandTypeSync();
              }, 50);
              setTimeout(() => {newSubgroupDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });}, 100);
            }
          }
        }
      }
    };
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
  });
}

function collectGenericFormData() {
  const data = {};
  const localStoragePersonIds = {};
  
  document.querySelectorAll('.person-buttons').forEach(buttonContainer => {
    const groupKey = buttonContainer.getAttribute('data-group');
    const suffix = buttonContainer.getAttribute('data-suffix');
    const activeButton = buttonContainer.querySelector('.person-btn.active');
    if (activeButton && groupKey) {
      const personId = activeButton.getAttribute('data-person-id');
      const person = window.getPersonById ? window.getPersonById(personId) : null;
      if (person && person.data) {
        localStoragePersonIds[groupKey] = personId;
        Object.keys(person.data).forEach(key => {
          const placeholder = suffix ? `${key}${suffix}` : key;
          data[placeholder] = person.data[key];
          if ((key === 'GT') && person.data[key]) {
            const sexPh = suffix ? `Sex${suffix}` : 'Sex';
            const gtPh = suffix ? `gt${suffix}` : 'gt';
            if (person.data[key] === 'Ông' || person.data[key] === 'ông') {
              data[sexPh] = 'Nam';
              data[gtPh] = 'ông';
            } else if (person.data[key] === 'Bà' || person.data[key] === 'bà') {
              data[sexPh] = 'Nữ';
              data[gtPh] = 'bà';
            }
          }
        });
      }
    }
  });
  
  document.querySelectorAll('input[data-ph], select[data-ph], textarea[data-ph]').forEach(el => {
    const ph = el.getAttribute('data-ph');
    if (!ph) return;
    
    const fieldType = el.getAttribute('data-type');
    if (fieldType === 'land_price_ref') {
      if (el.tagName === 'INPUT' && el.type === 'hidden') {data[ph] = el.value.trim();}
      return;
    }
    
    let value = el.value.trim();
    const moneyMatch = ph.match(/^Money(\d*)$/);
    if (moneyMatch && value) {
      const rawMoney = window.REGEX_HELPERS.removeNonDigits(value);
      if (rawMoney) {
        if (!value.includes(',')) {
          value = window.formatWithCommas ? window.formatWithCommas(rawMoney) : rawMoney;
          el.value = value;
        }
      }
    }

    const nameMatch = ph.match(/^Name(\d+)$/);
    if (nameMatch && value) {
      const number = nameMatch[1];
      const nameTKey = `NameT${number}`;
      const nameT = window.toTitleCase ? window.toTitleCase(value.trim()) : value.trim();
      if (nameT) {
        data[nameTKey] = nameT;
        const nameTField = document.querySelector(`[data-ph="${nameTKey}"]`);
        if (nameTField) {nameTField.value = nameT;}
      }
    }

    const sMatch = ph.match(/^S(\d*)$/);
    if (sMatch && value) {
      const rawArea = value.replace(/,/g, '');
      if (rawArea) {
        data[ph] = rawArea;
        value = rawArea;
      }
    }

    const landTypeSizeContainer = el.closest('.land-type-size-container');
    if (el.classList.contains('tag-input') && landTypeSizeContainer) {
      
      if (value && value.trim() !== '') {
        data[ph] = value;
      } else {
        const tagsWrapper = landTypeSizeContainer.querySelector('.tags-wrapper');
        if (tagsWrapper) {
          const tags = tagsWrapper.querySelectorAll('.land-type-tag');
          
          if (tags.length > 0) {
            const tagValues = [];
            const containerType = landTypeSizeContainer.getAttribute('data-type');
            
            tags.forEach(tagEl => {
              const codeSpan = tagEl.querySelector('.tag-code');
              const locationSpan = tagEl.querySelector('.tag-location');
              const areaSpan = tagEl.querySelector('.tag-area');
              
              if (codeSpan) {
                const code = codeSpan.textContent.trim();
                if (code) {
                  if (containerType === 'land_type_detail') {
                    let location = '';
                    let area = '';
                    
                    if (locationSpan) {
                      const locationText = locationSpan.textContent.trim();
                      location = locationText.replace(/^-\s*/, '').trim();
                    }
                    
                    if (areaSpan) {
                      const areaText = areaSpan.textContent.trim();
                      const areaMatch = areaText.match(/(\d+(?:\.\d+)?)/);
                      area = areaMatch ? areaMatch[1] : '';
                    }
                    
                    tagValues.push(`${code}|${location}|${area}`);
                  } else {
                    let area = '';
                    if (areaSpan) {
                      const areaText = areaSpan.textContent.trim();
                      const areaMatch = areaText.match(/(\d+(?:\.\d+)?)/);
                      area = areaMatch ? areaMatch[1] : '';
                    }
                    tagValues.push(`${code}|${area}`);
                  }
                }
              }
            });
            if (tagValues.length > 0) {
              value = tagValues.join(';');
            }
          }
        }
      }
      if (value && value.trim()) {
        const pairs = value.split(';').map(p => p.trim()).filter(Boolean);
        // Match both numeric and letter suffix patterns
        const loaiDatSMatch = ph.match(/^MDSD_dat(?:_([A-Z]))?_S(\d*)$/);
        if (loaiDatSMatch) {
          value = pairs.join(';');
          const letter = loaiDatSMatch[1];
          const number = loaiDatSMatch[2];
          let loaiDatKey;
          
          if (letter) {
            // Pattern: MDSD_dat_M_S -> MDSD_dat_M
            loaiDatKey = number ? `MDSD_dat_${letter}${number}` : `MDSD_dat_${letter}`;
          } else {
            // Pattern: MDSD_dat_S2 -> MDSD_dat2
            loaiDatKey = number ? `MDSD_dat${number}` : 'MDSD_dat';
          }
          
          if (!data[loaiDatKey]) {
            const codes = pairs.map(pair => {
              const match = pair.match(/^([A-Z]+)/);
              return match ? match[1] : '';
            }).filter(Boolean);
            if (codes.length > 0) {
              data[loaiDatKey] = codes.join('+');
            }
          }
        } else {
          const pairsWithArea = pairs.filter(p => /\d/.test(p));
          if (pairsWithArea.length === 0 && pairs.length > 0) {
            value = pairs.join('; ');
          } else {
            const formatted = pairsWithArea.map(pair => {
              const pipeMatch = pair.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/);
              if (pipeMatch) {return `code: ${pipeMatch[1]}; area: ${pipeMatch[2]}`;}
              return pair;
            }).join('; ');
            value = formatted || pairs.join('; '); 
          }
        }
      }
    }

    if (el.classList.contains('date-picker') && window.formatInputValue) {value = window.formatInputValue(value, ph, { type: 'date' });}
    if (el.classList.contains('datetime-picker')) {value = el.value.trim();}
    if (el.getAttribute('data-type') === 'multi-date' && ph) {
      // Multi-date field - keep JSON array for session storage, will be formatted for Word export later
      try {
        const dates = JSON.parse(value || '[]');
        if (dates.length > 0) {
          // Store as JSON string for session storage (can be parsed back)
          // Will be converted to comma-separated in generate.js for Word
          value = JSON.stringify(dates);
        } else {
          value = '';
        }
      } catch (e) {
        value = '';
      }
    }
    if (el.getAttribute('data-type') === 'htsd_custom' && ph) {
      const htsdContainer = el.closest('[data-field-type="htsd_custom"]');
      
      if (htsdContainer) {
        const loai1Active = htsdContainer.querySelector('.htsd-toggle-loai1')?.classList.contains('active') || false;
        const loai2Active = htsdContainer.querySelector('.htsd-toggle-loai2')?.classList.contains('active') || false;
        let printMode = null;
        if (loai1Active && !loai2Active) printMode = 'loai1';
        else if (loai2Active && !loai1Active) printMode = 'loai2';
        else if (loai1Active && loai2Active) printMode = 'both';
        data[ph] = { value: value || '', printMode: printMode};
        return;
      }
    }
    
    if (ph.includes('CCCD') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      if (window.REGEX.CCCD_PATTERN.test(digits)) {value = window.formatCCCD ? window.formatCCCD(digits) : digits;}
    }
    if (ph.includes('SDT') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      if (window.REGEX.PHONE_PATTERN.test(digits)) {value = window.formatPhoneNumber ? window.formatPhoneNumber(digits) : digits;}
    }
    if (ph.includes('MST') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      value = digits;
    }
    
    if ((ph.includes('GT') || ph.includes('GT')) && value) {
      const sexPh = ph.replace('GT', 'Sex').replace('GT', 'Sex');
      const gtPh = ph.replace('GT', 'gt').replace('GT', 'gt');
      if (value === 'Ông' || value === 'ông') {
        data[sexPh] = 'Nam';
        data[gtPh] = 'ông';
      } else if (value === 'Bà' || value === 'bà') {
        data[sexPh] = 'Nữ';
        data[gtPh] = 'bà';
      }
    }
    
    if (ph && (ph === 'HTSD_dat' || ph.match(/^HTSD_dat[A-Z]*\d*$/))) {
      if (data[ph] && typeof data[ph] === 'object' && data[ph].printMode) { 
        return;
      }
    }
    
    if (value !== '') {data[ph] = value;}
  });
  document.querySelectorAll('.address-group').forEach(addressGroup => {
    const provinceInput = addressGroup.querySelector('input[data-level="province"]');
    const wardInput = addressGroup.querySelector('input[data-level="ward"]');
    const villageInput = addressGroup.querySelector('input[data-level="village"]');
    if (!provinceInput) return;
    const mainId = provinceInput.getAttribute('data-main');
    if (!mainId) return;
    const phMatch = mainId.match(/input-([^-]+)/);
    if (!phMatch) return;
    const ph = phMatch[1];
    const parts = [];
    if (villageInput && villageInput.value.trim()) parts.push(villageInput.value.trim());
    if (wardInput && wardInput.value.trim()) parts.push(wardInput.value.trim());
    if (provinceInput && provinceInput.value.trim()) parts.push(provinceInput.value.trim());
    data[ph] = parts.join(', ');
  });
  
  const reusedGroupSources = window.stateManager?.getReusedGroupSources?.();
  if (reusedGroupSources && reusedGroupSources.size > 0) {
    reusedGroupSources.forEach((sourceInfo) => {
      const sourceData = sourceInfo.sourceData;
      if (sourceData) {
        if (sourceData.MDSD_dat_D && !data.MDSD_dat_D) {data.MDSD_dat_D = sourceData.MDSD_dat_D;}
        if (sourceData.MDSD_dat_S && !data.MDSD_dat_S) {data.MDSD_dat_S = sourceData.MDSD_dat_S;}
        if (sourceData.MDSD_dat && !data.MDSD_dat) {data.MDSD_dat = sourceData.MDSD_dat;}
        Object.keys(sourceData).forEach(key => {
          if (key.match(/^HTSD_dat[A-Z]*\d*$/) && !data[key]) {
            data[key] = sourceData[key];
          }
        });
      }
    });
  }
  generateAllLandTypeFormats(data);
  
  const ndbdToHdbdMap = {
    "Nhận chuyển nhượng quyền sử dụng đất": "Hợp đồng chuyển nhượng quyền sử dụng đất",
    "Nhận tặng cho quyền sử dụng đất": "Hợp đồng tặng cho quyền sử dụng đất",
    "Nhận thừa kế quyền sử dụng đất": "Hợp đồng thừa kế quyền sử dụng đất",
    "Nhận cấp đổi giấy chứng nhận quyền sử dụng đất": "Giấy chứng nhận quyền sử dụng đất"
  };
  
  if (data.NDBD && ndbdToHdbdMap[data.NDBD]) {data.HDBD = ndbdToHdbdMap[data.NDBD];}
  const diaChi = data.Dia_Chi ? data.Dia_Chi.trim() : '';
  const ngayStr = data.Ngay ? data.Ngay.trim() : '';
  let diaChiPart = diaChi || '............';
  if (diaChi && window.toTitleCase) {diaChiPart = window.toTitleCase(diaChi);}
  let ngayPart = '';
  
  if (ngayStr) {
    const dateParts = ngayStr.split('/');
    if (dateParts.length === 3) {
      const day = dateParts[0];
      const month = dateParts[1];
      const year = dateParts[2];
      ngayPart = `ngày ${day} tháng ${month} năm ${year}`;
    } else {
      const currentYear = new Date().getFullYear();
      ngayPart = `ngày......tháng.....năm ${currentYear}`;
    }
  } else {
    const currentYear = new Date().getFullYear();
    ngayPart = `ngày......tháng.....năm ${currentYear}`;
  }
  
  data.Ngay_Full = `${diaChiPart}, ${ngayPart}`;
  Object.keys(data).forEach(key => {
    if (key.startsWith('GT') && data[key]) {
      const suffix = key.replace('GT', '');
      const gtKey = `gt${suffix}`;
      if (data[key] === 'Ông') {
        data[gtKey] = 'ông';
      } else if (data[key] === 'Bà') {
        data[gtKey] = 'bà';
      }
    }
  });
  
  Object.keys(data).forEach(key => {
    const phMapping = window.stateManager?.getRenderDataStructures()?.phMapping || {};
    const fieldDef = phMapping[key];
    
    if (fieldDef && (fieldDef.type === 'compass' || fieldDef.type === 'currency')) {
      const value = data[key];
      if (value) {
        const textKey = `${key}TXT`;
        if (fieldDef.type === 'compass') {
          const areaText = window.numberToAreaWords ? window.numberToAreaWords(value) : '';
          if (areaText) data[textKey] = areaText;
        } else if (fieldDef.type === 'currency') {
          const rawMoney = typeof value === 'string' ? window.REGEX_HELPERS.removeNonDigits(value) : value;
          const moneyText = window.numberToVietnameseWords ? window.numberToVietnameseWords(rawMoney) : '';
          if (moneyText) data[textKey] = moneyText;
        }
        if (fieldDef.aliases) {
          const match = key.match(/^([A-Za-z_]+?)(\d*)$/);
          const suffix = match ? match[2] : '';
          const aliasTextKey = `${fieldDef.aliases}${suffix}TXT`;
          data[aliasTextKey] = data[textKey];
        }
      }
    }
  });
  window._localStoragePersonIds = localStoragePersonIds;
  
  return data;
}

if (typeof window !== 'undefined') {
  window.renderGenericForm = renderGenericForm;
  window.collectGenericFormData = collectGenericFormData;
  window.idToPhGeneric = idToPhGeneric;
  window.renderDropdownOptions = renderDropdownOptions;
}

if (typeof module !== 'undefined' && module.exports) {module.exports = {renderGenericForm, collectGenericFormData};}