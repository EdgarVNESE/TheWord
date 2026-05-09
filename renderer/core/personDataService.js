(function() {
  class PersonDataService {
    constructor() {
      this.people = [];
      this.labels = new Map();
      this.isLoaded = false;
      this.labelsLoaded = false;
    }

    async loadPeople() {
      try {
        await this.loadLabelsFromBaseConfig();
        if (!window.ipcRenderer) {
          console.error('IPC Renderer not available');
          this.people = [];
          this.isLoaded = true;
          return [];
        }
        const result = await window.ipcRenderer.invoke('read-local-storage');
        if (result.success && result.data) {
          const data = result.data;
          this.people = data.saved_people || [];
          let hasUpdates = false;
          this.people.forEach(person => {
            const oldNameMatch = person.name.match(/Người (\d+)/);
            if (oldNameMatch) {
              person.name = `NV ${oldNameMatch[1]}`;
              hasUpdates = true;
            }
          });
          if (hasUpdates) {await this.savePeople(this.people);}
          this.isLoaded = true;
          return this.people;
        }
        this.people = [];
        this.isLoaded = true;
        return [];
      } catch (error) {
        console.error('Failed to load people:', error);
        this.people = [];
        this.isLoaded = true;
        return [];
      }
    }
    
    async loadLabelsFromBaseConfig() {
      if (this.labelsLoaded) return;
      try {
        if (window.baseConfig && window.baseConfig.fieldSchemas && window.baseConfig.fieldSchemas.PersonalInfo) {
          const fields = window.baseConfig.fieldSchemas.PersonalInfo.fields;
          fields.forEach(field => {this.labels.set(field.name, field.label);});
          this.labelsLoaded = true;
          return;
        }
        const response = await fetch('renderer/config/baseConfig.json');
        if (response.ok) {
          const baseConfig = await response.json();
          if (baseConfig.fieldSchemas && baseConfig.fieldSchemas.PersonalInfo) {
            const fields = baseConfig.fieldSchemas.PersonalInfo.fields;
            fields.forEach(field => {this.labels.set(field.name, field.label);});
            this.labelsLoaded = true;
          }
        }
      } catch (error) {
        console.error('Failed to load labels from baseConfig:', error);
      }
    }

    async savePeople(people) {
      try {
        if (!window.ipcRenderer) {return false;}
        const data = {saved_people: people};
        const result = await window.ipcRenderer.invoke('write-local-storage', data);
        if (result.success) {
          this.people = people;
          return true;
        } else {
          return false;
        }
      } catch (error) {
        return false;
      }
    }

    getPerson(id) {
      if (!this.isLoaded) {return null;} 
      const person = this.people.find(p => p.id === id);
      return person || null;
    }

    trimData(data) {
      const trimmed = {};
      Object.keys(data).forEach(key => {
        const value = data[key];
        trimmed[key] = typeof value === 'string' ? value.trim() : value;
      });
      return trimmed;
    }

    async addPerson(data) {
      const newId = this.generatePersonId();
      const newName = this.generatePersonName();
      const trimmedData = this.trimData(data);
      const newPerson = {id: newId, name: newName, data: trimmedData};
      this.people.push(newPerson);
      const success = await this.savePeople(this.people);
      return success ? newPerson : null;
    }

    async updatePerson(id, newData) {
      const person = this.getPerson(id);
      if (!person) {return false;}
      const trimmedData = this.trimData(newData);
      person.data = { ...person.data, ...trimmedData };
      return await this.savePeople(this.people);
    }

    async deletePerson(id) {
      const index = this.people.findIndex(p => p.id === id);
      if (index === -1) {return false;}
      this.people.splice(index, 1);
      return await this.savePeople(this.people);
    }

    generatePersonId() {
      if (this.people.length === 0) {return 'PERSON1';}
      const numbers = this.people
        .map(p => {
          const match = p.id.match(/PERSON(\d+)/);
          return match ? parseInt(match[1]) : 0;
        })
        .filter(n => n > 0);
      const maxNumber = Math.max(...numbers, 0);
      return `PERSON${maxNumber + 1}`;
    }

    generatePersonName() {
      if (this.people.length === 0) {return 'NV 1';}
      const numbers = this.people
        .map(p => {
          const match = p.name.match(/NV (\d+)/);
          return match ? parseInt(match[1]) : 0;
        })
        .filter(n => n > 0);
      const maxNumber = Math.max(...numbers, 0);
      return `NV ${maxNumber + 1}`;
    }

    validatePersonData(data) {
      const errors = [];
      if (!window.baseConfig || !window.baseConfig.fieldSchemas || !window.baseConfig.fieldSchemas.PersonalInfo) {
        errors.push('Không thể load cấu hình fields');
        return {isValid: false, errors: errors};
      }
      
      const personalInfoFields = window.baseConfig.fieldSchemas.PersonalInfo.fields;
      const allowedFields = ['GT', 'Name', 'Date', 'CCCD', 'Noi_cap', 'Ngay_cap', 'SDT', 'Noi_tt_m', 'Cong_tac'];
      
      personalInfoFields
        .filter(fieldDef => allowedFields.includes(fieldDef.name))
        .forEach(fieldDef => {
          if (fieldDef.required) {
            if (!data[fieldDef.name] || data[fieldDef.name].trim() === '') {
              errors.push(`${fieldDef.label} không được để trống`);
            }
          }
        });
      
      if (data.CCCD && data.CCCD.trim() !== '') {
        const cccdValue = window.REGEX_HELPERS?.removeNonDigits(data.CCCD.trim()) || data.CCCD.trim();
        if (window.REGEX && window.REGEX.CCCD_PATTERN && !window.REGEX.CCCD_PATTERN.test(cccdValue)) {
          const label = this.getLabel('CCCD');
          errors.push(`${label} phải là 9 hoặc 12 số`);
        }
      }
      return {isValid: errors.length === 0, errors: errors};
    }
    getLabel(key) {return this.labels.get(key) || key;}
  }

  if (typeof window !== 'undefined') {
    window.personDataService = new PersonDataService();
    window.loadSavedPeople = async function() {
      if (!window.personDataService) {return [];}
      await window.personDataService.loadPeople();
      return window.personDataService.people;
    };
    window.getPersonById = function(personId) {
      if (!window.personDataService || !window.personDataService.isLoaded) {return null;}
      return window.personDataService.getPerson(personId);
    };
  }
})();