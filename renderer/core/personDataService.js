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
        if (window.ipcRenderer) {
          const result = await window.ipcRenderer.invoke('read-local-storage');
          if (result.success && result.data) {
            const data = result.data;
            this.people = data.saved_people || [];
            
            // Migration: Update old "Người X" names to "NV X" format
            let hasUpdates = false;
            this.people.forEach(person => {
              const oldNameMatch = person.name.match(/Người (\d+)/);
              if (oldNameMatch) {
                person.name = `NV ${oldNameMatch[1]}`;
                hasUpdates = true;
              }
            });
            
            // Save if we made updates
            if (hasUpdates) {
              await this.savePeople(this.people);
            }
            
            if (data.label_config) {
              Object.entries(data.label_config).forEach(([key, label]) => {this.labels.set(key, label);});
              this.labelsLoaded = true;
            }
            this.isLoaded = true;
            return this.people;
          }
        }
        
        const response = await fetch('renderer/config/local_storage.json');
        if (!response.ok) {
          this.people = [];
          return [];
        }
        
        const data = await response.json();
        this.people = data.saved_people || [];
        
        // Migration: Update old "Người X" names to "NV X" format
        let hasUpdates = false;
        this.people.forEach(person => {
          const oldNameMatch = person.name.match(/Người (\d+)/);
          if (oldNameMatch) {
            person.name = `NV ${oldNameMatch[1]}`;
            hasUpdates = true;
          }
        });
        
        // Note: Can't save updates when loading from static file
        
        if (data.label_config) {
          Object.entries(data.label_config).forEach(([key, label]) => {this.labels.set(key, label);});
          this.labelsLoaded = true;
        }
        this.isLoaded = true;
        return this.people;
      } catch (error) {
        this.people = [];
        return [];
      }
    }

    async savePeople(people) {
      try {
        if (!window.ipcRenderer) {return false;}
        const labelConfig = {};
        this.labels.forEach((value, key) => {labelConfig[key] = value;});
        const data = {
          label_config: labelConfig,
          saved_people: people
        };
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

    async addPerson(data) {
      const newId = this.generatePersonId();
      const newName = this.generatePersonName();
      const newPerson = {id: newId, name: newName, data: { ...data }};
      this.people.push(newPerson);
      const success = await this.savePeople(this.people);
      return success ? newPerson : null;
    }

    async updatePerson(id, newData) {
      const person = this.getPerson(id);
      if (!person) {return false;}
      person.data = { ...person.data, ...newData };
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
      if (this.people.length === 0) {
        return 'NV 1';
      }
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
      const requiredFields = ['Name', 'Gender', 'Date', 'CCCD', 'Noi_Cap', 'Ngay_Cap', 'Address'];
      requiredFields.forEach(field => {
        if (!data[field] || data[field].trim() === '') {
          const label = this.getLabel(field);
          errors.push(`${label} không được để trống`);
        }
      });
      if (data.CCCD && data.CCCD.trim() !== '') {
        const cccdValue = window.REGEX_HELPERS.removeNonDigits(data.CCCD.trim());
        if (!window.REGEX.CCCD_PATTERN.test(cccdValue)) {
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
      if (!window.personDataService) {
        return [];
      }
      await window.personDataService.loadPeople();
      return window.personDataService.people;
    };
    
    window.getPersonById = function(personId) {
      if (!window.personDataService || !window.personDataService.isLoaded) {return null;}
      return window.personDataService.getPerson(personId);
    };
  }
})();