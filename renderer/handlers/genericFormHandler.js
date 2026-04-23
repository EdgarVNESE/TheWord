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
  const baseFieldsFromVND = window.processVNDPlaceholders(expandedPlaceholders, config);
  baseFieldsFromVND.forEach(field => {if (!expandedPlaceholders.includes(field)) {expandedPlaceholders.push(field);}});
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
                  ${person.data.Name}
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
          const currentFormData = {};
          const visibleInputs = document.querySelectorAll('.form-section.active [data-ph]');
          visibleInputs.forEach(el => {
            const ph = el.getAttribute('data-ph');
            if (!ph) return;
            const fieldType = el.getAttribute('data-type');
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
          const complexFieldsData = window.collectGenericFormData ? window.collectGenericFormData() : {};
          window.enabledGroups.delete(groupKey);
          await renderGenericForm(placeholders, config, folderPath);
          requestAnimationFrame(() => {
            setTimeout(() => {
              if (Object.keys(currentFormData).length > 0) {
                const updates = [];
                Object.keys(currentFormData).forEach(ph => {
                  const element = document.querySelector(`[data-ph="${ph}"]`);
                  if (!element) return;
                  const fieldType = element.getAttribute('data-type');
                  const value = currentFormData[ph];
                  if (!value) return; 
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
                  if (ph.includes('Address') && typeof value === 'string') {
                    updates.push(() => {
                      if (window.DataFiller && window.DataFiller.fillAddressField) {
                        window.DataFiller.fillAddressField(ph, value);
                      }
                    });
                    return;
                  }
                  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') {
                    updates.push(() => {
                      element.value = value;
                      if (element._flatpickr && value) {
                        const dateMatch = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
                        if (dateMatch) {
                          const [, day, month, year] = dateMatch;
                          const date = new Date(year, parseInt(month) - 1, day);
                          element._flatpickr.setDate(date, false);
                        }
                      }
                      element.dispatchEvent(new Event('input', { bubbles: true }));
                      element.dispatchEvent(new Event('change', { bubbles: true }));
                    });
                  }
                });
                updates.forEach(update => update());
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
      }, 200); 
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
    const numericMatch = ph.match(/^MDSD_dat(_[SD])?(\d+)$/);
    if (numericMatch && numericMatch[2]) {
      suffixes.add(numericMatch[2]);
    }
    const letterNumberBasicMatch = ph.match(/^MDSD_dat_([A-Z])(\d+)$/);
    if (letterNumberBasicMatch) {
      const letter = letterNumberBasicMatch[1];
      const number = letterNumberBasicMatch[2];
      suffixes.add(`_${letter}${number}`);
    }
    const letterNumberSizeDetailMatch = ph.match(/^MDSD_dat_([A-Z])_([SD])(\d+)$/);
    if (letterNumberSizeDetailMatch) {
      const letter = letterNumberSizeDetailMatch[1];
      const number = letterNumberSizeDetailMatch[3];
      suffixes.add(`_${letter}${number}`);
    }
    const letterOnlyBasicMatch = ph.match(/^MDSD_dat_([A-Z])$/);
    if (letterOnlyBasicMatch) {
      const letter = letterOnlyBasicMatch[1];
      suffixes.add(`_${letter}`);
    }
    const letterOnlySizeDetailMatch = ph.match(/^MDSD_dat_([A-Z])_([SD])$/);
    if (letterOnlySizeDetailMatch) {
      const letter = letterOnlySizeDetailMatch[1];
      suffixes.add(`_${letter}`);
    }
  });
  suffixes.forEach(suffix => {
    let loaiDatKey, loaiDatSKey, loaiDatDKey;
    if (suffix.startsWith('_')) {
      const match = suffix.match(/^_([A-Z])(\d*)$/);
      if (match) {
        const letter = match[1];
        const number = match[2];
        loaiDatKey = `MDSD_dat_${letter}${number}`;
        loaiDatSKey = `MDSD_dat_${letter}_S${number}`;
        loaiDatDKey = `MDSD_dat_${letter}_D${number}`;
      } else {
        loaiDatKey = `MDSD_dat${suffix}`;
        loaiDatSKey = `MDSD_dat${suffix}_S`;
        loaiDatDKey = `MDSD_dat${suffix}_D`;
      }
    } else {
      loaiDatKey = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
      loaiDatSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      loaiDatDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    }
    const hasLoaiDatD = allPlaceholders.some(ph => ph === loaiDatDKey);
    const hasLoaiDatS = allPlaceholders.some(ph => ph === loaiDatSKey);
    const hasLoaiDat = allPlaceholders.some(ph => ph === loaiDatKey);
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
  let html = `<p style="margin-bottom: 10px; font-size: 16px;"><strong></strong></p>`;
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
        if (targetSubgroup) {
          const subgroupContainer = document.querySelector(`.form-subgroup[data-subgroup-id="${targetSubgroup}"]`);
          if (subgroupContainer) {
            const fields = subgroupContainer.querySelectorAll('[data-ph]');
            fields.forEach(field => {
              const fieldType = field.getAttribute('data-type');
              if (fieldType === 'htsd_custom' || fieldType === 'land_type_detail' || 
                  fieldType === 'land_type_size' || fieldType === 'land_type') {
                return;
              }

              if (fieldType === 'land_price_ref') {
                field.value = '';
                const displayContainer = document.getElementById(`${field.id}_display`);
                if (displayContainer) {
                  displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Click để chọn từ bảng giá đất...</span>';
                }
                if (field.dataset.landPriceData) {
                  field.dataset.landPriceData = JSON.stringify([]);
                }
                return;
              }
              
              if (fieldType === 'price_land') {
                field.value = '';
                const displayContainer = document.getElementById(`${field.id}_display`);
                if (displayContainer) {
                  displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Giá trị tự động từ bảng giá đất</span>';
                }
                return;
              }
              
              if (fieldType === 'multi-date') {
                field.value = '[]';
                const chipsContainer = document.getElementById(`${field.id}_chips`);
                if (chipsContainer) {
                  chipsContainer.innerHTML = '';
                }
                return;
              }
              
              if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA') {
                field.value = '';
                if (field._flatpickr) {
                  field._flatpickr.clear();
                }
              } else if (field.tagName === 'SELECT') {
                field.selectedIndex = 0;
              }
            });
            
            const addressGroups = subgroupContainer.querySelectorAll('.address-group');
            addressGroups.forEach(group => {
              const inputs = group.querySelectorAll('input');
              inputs.forEach(input => {
                input.value = '';
                input.disabled = input.getAttribute('data-level') !== 'province';
                if (input._addressSetup) {
                  input._addressSetup.selectedProvince = null;
                  input._addressSetup.selectedWard = null;
                }
              });
            });
            
            const personButtons = subgroupContainer.querySelectorAll('.person-buttons');
            personButtons.forEach(buttonContainer => {
              const buttons = buttonContainer.querySelectorAll('.person-btn');
              buttons.forEach(btn => btn.classList.remove('active'));
            });
          }
        }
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
      if (window.sessionStorageManager && window.profileManager) {
        const allData = window.sessionStorageManager.getAllSessionData();
        if (allData && allData[groupKey]) {
          delete allData[groupKey];
          const selectedProfileId = window.profileManager.getSelectedProfileId();
          if (selectedProfileId.commune && selectedProfileId.profile) {
            window.profileManager.saveToProfile(selectedProfileId.commune, selectedProfileId.profile, allData);
          }
        }
      }
      const activeSection = document.querySelector('.form-section.active');
      if (activeSection) {
        const allDropdowns = activeSection.querySelectorAll('.reuse-dropdown-menu');
        allDropdowns.forEach(menu => {
          const targetGroup = menu.getAttribute('data-target-group');
          const targetSubgroup = menu.getAttribute('data-target-subgroup');
          const targetSuffix = menu.getAttribute('data-target-suffix');
          if (targetGroup && targetSubgroup) {
            const availableGroups = window.sessionStorageManager.getAvailableMenGroups();
            const renderParams = window.stateManager.getRenderParams();
            const config = renderParams ? renderParams.config : null;
            if (!config) return;
            let filteredGroups = [];
            if (targetSubgroup.startsWith('MEN')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('MEN'));
            } else if (targetSubgroup.startsWith('LEGAL')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('LEGAL'));
            } else if (targetSubgroup.startsWith('INFO')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('INFO'));
            } else if (targetSubgroup.startsWith('CONTRACT')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('CONTRACT'));
            } else if (targetSubgroup.startsWith('ASSET')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('ASSET'));
            } else if (targetSubgroup.startsWith('HOME')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('HOME'));
            }
            let optionsHtml = `
              <div class="reuse-option" data-value="">
                <span>-- Nhập mới --</span>
              </div>
            `;
            filteredGroups.forEach(group => {
              const displayName = group.displayName || group.groupKey;
              const actualFileName = group.fileName || '';
              const actualSourceGroupKey = group.groupKey;
              optionsHtml += `
                <div class="reuse-option" data-value="${actualSourceGroupKey}" data-file-name="${actualFileName}" data-source-group-key="${actualSourceGroupKey}">
                  <span>${displayName}</span>
                  <div class="reuse-option-actions">
                    <button class="transfer-reuse-btn" data-file-name="${actualFileName}" data-group-key="${actualSourceGroupKey}" title="Chuyển">🔄</button>
                    <button class="delete-reuse-btn" data-file-name="${actualFileName}" data-group-key="${actualSourceGroupKey}" title="Xóa">🗑️</button>
                  </div>
                </div>
              `;
            });
            menu.innerHTML = optionsHtml;
          }
        });
        setupReuseDataListeners();
      }
      showSuccess('Đã xóa dữ liệu');
    };
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
  });

  // Transfer buttons
  const transferButtons = activeSection.querySelectorAll('.transfer-reuse-btn');
  transferButtons.forEach(btn => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) {btn.removeEventListener('click', oldHandler);}
    const handler = async (e) => {
      e.stopPropagation();
      e.preventDefault();
      const fileName = btn.getAttribute('data-file-name');
      const groupKey = btn.getAttribute('data-group-key');
      await showTransferDataModal(groupKey, fileName);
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
      const value = (el.value || '').trim();
      if (value) {
        data[ph] = value;
      }
      return;
    }
    if (fieldType === 'price_land') {
      const value = (el.value || '').trim();
      if (value) {
        data[ph] = value;
      }
      return;
    }
    let value = (el.value || '').trim();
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
        data[ph] = pairs.join(';');
        return;
      }
    }
    if (el.classList.contains('date-picker') && window.formatInputValue) {value = window.formatInputValue(value, ph, { type: 'date' });}
    if (el.classList.contains('datetime-picker')) {value = el.value.trim();}
    if (el.getAttribute('data-type') === 'multi-date' && ph) {
      try {
        const dates = JSON.parse(value || '[]');
        if (dates.length > 0) {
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
    const phMatch = ph.match(/^([A-Za-z_]+?)(\d*)$/);
    if (phMatch) {
      const baseName = phMatch[1];
      if (baseName.endsWith('SUM') || baseName === 'ThueVND') {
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
  const landTypeFields = {};
  Object.keys(data).forEach(key => {
    if (!key.startsWith('MDSD_dat')) {
      return;
    }
    const letterVariantMatch = key.match(/^MDSD_dat_([A-Z])_([SD])(\d*)$/);
    if (letterVariantMatch) {
      const letter = letterVariantMatch[1]; 
      const variant = letterVariantMatch[2]; 
      const suffix = letterVariantMatch[3] || ''; 
      const base = `MDSD_dat_${letter}`; 
      const fullBase = `${base}${suffix}`; 
      if (!landTypeFields[fullBase]) {
        landTypeFields[fullBase] = {
          base: null,
          S: null,
          D: null,
          suffix: suffix,
          pattern: 'letter'
        };
      }
      if (variant === 'S') {
        landTypeFields[fullBase].S = data[key];
      } else if (variant === 'D') {
        landTypeFields[fullBase].D = data[key];
      }
      return;
    }
    const letterNumberMatch = key.match(/^MDSD_dat_([A-Z])(\d+)$/);
    if (letterNumberMatch) {
      const letter = letterNumberMatch[1]; 
      const suffix = letterNumberMatch[2]; 
      if (letter === 'S' || letter === 'D') {
      } else {
        const base = `MDSD_dat_${letter}`; 
        const fullBase = `${base}${suffix}`; 
        if (!landTypeFields[fullBase]) {
          landTypeFields[fullBase] = {
            base: data[key],
            S: null,
            D: null,
            suffix: suffix,
            pattern: 'letter'
          };
        } else {
          landTypeFields[fullBase].base = data[key];
        }
        return;
      }
    }
    const letterMatch = key.match(/^MDSD_dat_([A-Z])$/);
    if (letterMatch) {
      const letter = letterMatch[1]; 
      if (letter === 'S' || letter === 'D') {
      } else {
        const base = `MDSD_dat_${letter}`; 
        if (!landTypeFields[base]) {
          landTypeFields[base] = {
            base: data[key],
            S: null,
            D: null,
            suffix: '',
            pattern: 'letter'
          };
        } else {
          landTypeFields[base].base = data[key];
        }
        return;
      }
    }
    const variantNumberMatch = key.match(/^MDSD_dat_([SD])(\d+)$/);
    if (variantNumberMatch) {
      const variant = variantNumberMatch[1]; 
      const suffix = variantNumberMatch[2]; 
      const fullBase = `MDSD_dat${suffix}`; 
      if (!landTypeFields[fullBase]) {
        landTypeFields[fullBase] = {
          base: null,
          S: null,
          D: null,
          suffix: suffix,
          pattern: 'numeric'
        };
      }
      if (variant === 'S') {
        landTypeFields[fullBase].S = data[key];
      } else if (variant === 'D') {
        landTypeFields[fullBase].D = data[key];
      }
      return;
    }
    const variantMatch = key.match(/^MDSD_dat_([SD])$/);
    if (variantMatch) {
      const variant = variantMatch[1]; 
      if (!landTypeFields['MDSD_dat']) {
        landTypeFields['MDSD_dat'] = {
          base: null,
          S: null,
          D: null,
          suffix: '',
          pattern: 'numeric'
        };
      }
      if (variant === 'S') {
        landTypeFields['MDSD_dat'].S = data[key];
      } else if (variant === 'D') {
        landTypeFields['MDSD_dat'].D = data[key];
      }
      return;
    }
    const numberMatch = key.match(/^MDSD_dat(\d+)$/);
    if (numberMatch) {
      const suffix = numberMatch[1]; 
      const fullBase = `MDSD_dat${suffix}`; 
      if (!landTypeFields[fullBase]) {
        landTypeFields[fullBase] = {
          base: data[key],
          S: null,
          D: null,
          suffix: suffix,
          pattern: 'numeric'
        };
      } else {
        landTypeFields[fullBase].base = data[key];
      }
      return;
    }
    if (key === 'MDSD_dat') {
      if (!landTypeFields['MDSD_dat']) {
        landTypeFields['MDSD_dat'] = {
          base: data[key],
          S: null,
          D: null,
          suffix: '',
          pattern: 'numeric'
        };
      } else {
        landTypeFields['MDSD_dat'].base = data[key];
      }
    }
  });
  Object.keys(landTypeFields).forEach(fullBase => {
    const field = landTypeFields[fullBase];
    const suffix = field.suffix;
    const pattern = field.pattern;
    let baseKey, sKey, dKey;
    if (pattern === 'letter') {
      const baseWithoutSuffix = fullBase.replace(/\d+$/, ''); 
      if (suffix) {
        baseKey = fullBase; 
        sKey = `${baseWithoutSuffix}_S${suffix}`; 
        dKey = `${baseWithoutSuffix}_D${suffix}`; 
      } else {
        baseKey = fullBase; 
        sKey = `${fullBase}_S`; 
        dKey = `${fullBase}_D`; 
      }
    } else {
      baseKey = fullBase;
      sKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      dKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    }
    const hasBase = field.base !== null;
    const hasS = field.S !== null;
    const hasD = field.D !== null;
    const count = (hasBase ? 1 : 0) + (hasS ? 1 : 0) + (hasD ? 1 : 0);
    if (count === 3) {
      return;
    }
    if (field.S && !field.base) {
      if (!data[baseKey]) {
        data[baseKey] = window.LandTypeHandlers?.convertLoaiDatStoBasic?.(field.S) || field.S.split(';').map(p => p.split('|')[0]).join(';');
      }
      if (!field.D && !data[dKey]) {
        data[dKey] = window.LandTypeHandlers?.convertLoaiDatStoD?.(field.S) || field.S;
      }
    } else if (field.D && !field.base) {
      if (!data[baseKey]) {
        data[baseKey] = window.LandTypeHandlers?.convertLoaiDatDtoBasic?.(field.D) || field.D.split(';').map(p => p.split('|')[0]).join(';');
      }
      if (!field.S && !data[sKey]) {
        data[sKey] = window.LandTypeHandlers?.convertLoaiDatDtoS?.(field.D) || field.D;
      }
    } else if (field.base && !field.S) {
      if (!data[sKey]) {
        data[sKey] = window.LandTypeHandlers?.convertLoaiDatBasicToS?.(field.base) || field.base;
      }
      if (!field.D && !data[dKey]) {
        data[dKey] = window.LandTypeHandlers?.convertLoaiDatBasicToD?.(field.base) || field.base;
      }
    }
    if (!field.base && field.S && field.D && !data[baseKey]) {
      data[baseKey] = window.LandTypeHandlers?.convertLoaiDatStoBasic?.(field.S) || field.S.split(';').map(p => p.split('|')[0]).join(';');
    }
  });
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
  
  if (ngayStr) {
    const dateParts = ngayStr.split('/');
    if (dateParts.length === 3) {
      const day = dateParts[0];
      const month = dateParts[1];
      const year = dateParts[2];
      data.Ngay = `Ngày ${day} tháng ${month} năm ${year}`;
    } else {
      const currentYear = new Date().getFullYear();
      data.Ngay = `Ngày.....tháng.......năm ${currentYear}`;
    }
  } else {
    const currentYear = new Date().getFullYear();
    data.Ngay = `Ngày.....tháng.......năm ${currentYear}`;
  }
  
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

async function showTransferDataModal(groupKey, fileName) {
  const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
  if (!currentProfile) {
    showError('Không thể xác định hồ sơ hiện tại');
    return;
  }

  // Store transfer context in window for profile manager to use
  window._transferDataContext = {
    groupKey: groupKey,
    fileName: fileName,
    sourceCommune: currentProfile.commune,
    sourceProfile: currentProfile.profile
  };

  // Open profile management modal
  if (window.managementPage && window.managementPage.openProfileManagement) {
    window.managementPage.openProfileManagement();
  } else {
    showError('Không thể mở quản lý hồ sơ');
  }
}

async function transferDataToProfile(groupKey, fileName, targetCommune, targetProfile) {
  try {
    const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
    if (!currentProfile) {
      showError('Không thể xác định hồ sơ hiện tại');
      return;
    }

    // Get the data to transfer
    const currentData = window.sessionStorageManager?.getAllSessionData?.() || {};
    const dataToTransfer = currentData[groupKey];
    
    if (!dataToTransfer) {
      showError('Không tìm thấy dữ liệu để chuyển');
      return;
    }

    // Confirm transfer
    const confirmed = await new Promise((resolve) => {
      showConfirm(
        `Di chuyển dữ liệu từ "${currentProfile.displayName}" sang "${targetCommune} - ${targetProfile}"?\n\nDữ liệu sẽ được chuyển sang hồ sơ đích và XÓA khỏi hồ sơ hiện tại.`,
        () => resolve(true),
        () => resolve(false)
      );
    });

    if (!confirmed) return;

    // Get target profile data
    const targetProfileData = window.profileManager?.getProfileData?.(targetCommune, targetProfile) || {};
    
    // Add the data to target profile
    targetProfileData[groupKey] = { ...dataToTransfer };
    
    // Save to target profile
    const targetSuccess = window.profileManager?.saveToProfile?.(targetCommune, targetProfile, targetProfileData);
    
    if (!targetSuccess) {
      showError('Không thể chuyển dữ liệu sang hồ sơ đích');
      return;
    }

    // Delete data from source profile
    delete currentData[groupKey];
    const sourceSuccess = window.profileManager?.saveToProfile?.(
      currentProfile.commune, 
      currentProfile.profile, 
      currentData
    );
    
    if (sourceSuccess) {
      showSuccess(`Đã di chuyển dữ liệu sang "${targetCommune} - ${targetProfile}"`);
      
      // Refresh the reuse dropdown to remove the transferred data
      const activeSection = document.querySelector('.form-section.active');
      if (activeSection) {
        const allDropdowns = activeSection.querySelectorAll('.reuse-dropdown-menu');
        allDropdowns.forEach(menu => {
          const targetGroup = menu.getAttribute('data-target-group');
          const targetSubgroup = menu.getAttribute('data-target-subgroup');
          
          if (targetGroup && targetSubgroup) {
            const availableGroups = window.sessionStorageManager.getAvailableMenGroups();
            const renderParams = window.stateManager.getRenderParams();
            const config = renderParams ? renderParams.config : null;
            if (!config) return;
            
            let filteredGroups = [];
            if (targetSubgroup.startsWith('MEN')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('MEN'));
            } else if (targetSubgroup.startsWith('LEGAL')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('LEGAL'));
            } else if (targetSubgroup.startsWith('INFO')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('INFO'));
            } else if (targetSubgroup.startsWith('CONTRACT')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('CONTRACT'));
            } else if (targetSubgroup.startsWith('ASSET')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('ASSET'));
            } else if (targetSubgroup.startsWith('HOME')) {
              filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('HOME'));
            }
            
            let optionsHtml = `
              <div class="reuse-option" data-value="">
                <span>-- Nhập mới --</span>
              </div>
            `;
            
            filteredGroups.forEach(group => {
              const displayName = group.displayName || group.groupKey;
              const actualFileName = group.fileName || '';
              const actualSourceGroupKey = group.groupKey;
              optionsHtml += `
                <div class="reuse-option" data-value="${actualSourceGroupKey}" data-file-name="${actualFileName}" data-source-group-key="${actualSourceGroupKey}">
                  <span>${displayName}</span>
                  <div class="reuse-option-actions">
                    <button class="transfer-reuse-btn" data-file-name="${actualFileName}" data-group-key="${actualSourceGroupKey}" title="Chuyển">🔄</button>
                    <button class="delete-reuse-btn" data-file-name="${actualFileName}" data-group-key="${actualSourceGroupKey}" title="Xóa">🗑️</button>
                  </div>
                </div>
              `;
            });
            
            menu.innerHTML = optionsHtml;
          }
        });
        
        // Re-setup listeners
        if (window.setupReuseDataListeners) {
          window.setupReuseDataListeners();
        }
      }
      
      // Clear transfer context
      window._transferDataContext = null;
    } else {
      showError('Không thể xóa dữ liệu khỏi hồ sơ gốc');
    }
  } catch (error) {
    console.error('Error transferring data:', error);
    showError(`Lỗi khi chuyển dữ liệu: ${error.message}`);
  }
}

if (typeof window !== 'undefined') {
  window.renderGenericForm = renderGenericForm;
  window.collectGenericFormData = collectGenericFormData;
  window.idToPhGeneric = idToPhGeneric;
  window.renderDropdownOptions = renderDropdownOptions;
  window.showTransferDataModal = showTransferDataModal;
  window.transferDataToProfile = transferDataToProfile;
}
if (typeof module !== 'undefined' && module.exports) {module.exports = {renderGenericForm, collectGenericFormData};}