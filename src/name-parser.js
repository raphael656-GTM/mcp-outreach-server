/**
 * Advanced Name Parser Module
 * Handles complex name parsing with support for various naming conventions,
 * prefixes, suffixes, and international formats
 */

class NameParser {
  constructor() {
    // Common name prefixes (titles)
    this.prefixes = new Set([
      'mr', 'mrs', 'ms', 'miss', 'dr', 'doctor', 'prof', 'professor',
      'rev', 'reverend', 'fr', 'father', 'sr', 'sister', 'sir', 'dame',
      'hon', 'honorable', 'pres', 'president', 'gov', 'governor',
      'ofc', 'officer', 'msgr', 'monsignor', 'br', 'brother',
      'supt', 'superintendent', 'rep', 'representative', 'sen', 'senator',
      'amb', 'ambassador', 'treas', 'treasurer', 'sec', 'secretary',
      'pvt', 'private', 'cpl', 'corporal', 'sgt', 'sergeant',
      'maj', 'major', 'capt', 'captain', 'cmdr', 'commander',
      'lt', 'lieutenant', 'col', 'colonel', 'gen', 'general'
    ]);

    // Common name suffixes
    this.suffixes = new Set([
      'jr', 'junior', 'sr', 'senior', 'i', 'ii', 'iii', 'iv', 'v',
      'esq', 'esquire', 'phd', 'md', 'dds', 'dvm', 'jd', 'od',
      'do', 'dc', 'pharmd', 'rn', 'np', 'pa', 'ma', 'ms', 'mba',
      'mfa', 'mpa', 'mph', 'mphil', 'edd', 'dba', 'lld', 'engd',
      'cpa', 'cfa', 'cfp', 'clu', 'chfc', 'cic', 'cism', 'cissp',
      'pmp', 'pe', 'ra', 'aia', 'faia', 'riba', 'friba'
    ]);

    // Compound surname indicators
    this.compoundIndicators = new Set([
      'de', 'da', 'di', 'del', 'della', 'des', 'du', 'der', 'den',
      'van', 'von', 'vom', 'zum', 'zur', 'la', 'le', 'los', 'las',
      'mac', 'mc', 'o', "o'", 'san', 'st', 'ste', 'bin', 'ibn',
      'bint', 'binti', 'al', 'el', 'ul', 'banu', 'dos', 'das',
      'af', 'av', 'ap', 'abu', 'ben', 'ter', 'ten'
    ]);

    // Common nicknames and their formal equivalents
    this.nicknames = {
      // A names
      'abby': ['abigail'],
      'al': ['alan', 'albert', 'alexander', 'alfred', 'alvin'],
      'alex': ['alexander', 'alexandra', 'alexis'],
      'andy': ['andrew', 'andrea'],
      'angie': ['angela', 'angelina'],
      'ann': ['anna', 'anne', 'annette'],
      
      // B names
      'barb': ['barbara'],
      'ben': ['benjamin', 'benedict', 'bennet'],
      'bert': ['albert', 'bertram', 'gilbert', 'herbert', 'robert'],
      'beth': ['elizabeth', 'bethany'],
      'bill': ['william'],
      'billy': ['william'],
      'bob': ['robert'],
      'bobby': ['robert'],
      
      // C names
      'carol': ['caroline'],
      'cathy': ['catherine', 'kathleen'],
      'charlie': ['charles'],
      'chris': ['christopher', 'christine', 'christina'],
      'chuck': ['charles'],
      'cindy': ['cynthia'],
      
      // D names
      'dan': ['daniel'],
      'danny': ['daniel'],
      'dave': ['david'],
      'deb': ['deborah', 'debra'],
      'debbie': ['deborah', 'debra'],
      'dick': ['richard'],
      'don': ['donald'],
      'doug': ['douglas'],
      
      // E names
      'ed': ['edward', 'edmund', 'edgar'],
      'eddie': ['edward', 'edmund'],
      'ellie': ['elizabeth', 'ellen', 'eleanor'],
      'liz': ['elizabeth'],
      'lizzie': ['elizabeth'],
      
      // F names
      'frank': ['francis', 'franklin'],
      'fred': ['frederick', 'alfred'],
      
      // G names
      'gabe': ['gabriel'],
      'gene': ['eugene'],
      'greg': ['gregory'],
      
      // H names
      'hank': ['henry'],
      'harry': ['harold', 'henry'],
      
      // J names
      'jack': ['john', 'jackson'],
      'jackie': ['jacqueline', 'jackson'],
      'jake': ['jacob', 'james'],
      'jamie': ['james'],
      'jan': ['janet', 'janice'],
      'jane': ['janet', 'janice'],
      'jeff': ['jeffrey'],
      'jen': ['jennifer'],
      'jenny': ['jennifer'],
      'jerry': ['gerald', 'jeremiah', 'jerome'],
      'jess': ['jessica', 'jesse'],
      'jessie': ['jessica'],
      'jim': ['james'],
      'jimmy': ['james'],
      'jo': ['joseph', 'joanna', 'josephine'],
      'joe': ['joseph'],
      'joey': ['joseph'],
      'john': ['jonathan'],
      'johnny': ['john', 'jonathan'],
      'jon': ['jonathan'],
      'josh': ['joshua'],
      'judy': ['judith'],
      'julie': ['julia'],
      
      // K names
      'kate': ['katherine', 'kathleen'],
      'kathy': ['katherine', 'kathleen'],
      'katie': ['katherine', 'kathleen'],
      'ken': ['kenneth'],
      'kenny': ['kenneth'],
      'kim': ['kimberly'],
      
      // L names
      'larry': ['lawrence'],
      'lauren': ['laurence'],
      'leo': ['leonard', 'leopold'],
      'les': ['leslie', 'lester'],
      'linda': ['melinda'],
      'lisa': ['elizabeth', 'melissa'],
      'lori': ['lorraine'],
      'lou': ['louis', 'louise'],
      
      // M names
      'maddie': ['madison', 'madeline'],
      'maggie': ['margaret'],
      'mandy': ['amanda'],
      'marge': ['margaret'],
      'mark': ['marcus'],
      'marty': ['martin'],
      'matt': ['matthew'],
      'max': ['maximilian', 'maxwell'],
      'meg': ['margaret', 'megan'],
      'mel': ['melvin', 'melissa', 'melanie'],
      'mick': ['michael'],
      'mickey': ['michael'],
      'mike': ['michael'],
      'molly': ['mary'],
      
      // N names
      'nancy': ['ann', 'anne'],
      'nat': ['nathan', 'nathaniel'],
      'nate': ['nathan', 'nathaniel'],
      'nick': ['nicholas'],
      'nicky': ['nicholas', 'nicole'],
      
      // P names
      'pat': ['patrick', 'patricia'],
      'patty': ['patricia'],
      'patti': ['patricia'],
      'patsy': ['patricia'],
      'paul': ['paulo'],
      'peggy': ['margaret'],
      'penny': ['penelope'],
      'pete': ['peter'],
      'phil': ['philip', 'phillip'],
      
      // R names
      'ray': ['raymond'],
      'rich': ['richard'],
      'rick': ['richard', 'frederick'],
      'ricky': ['richard'],
      'rob': ['robert'],
      'robbie': ['robert'],
      'ron': ['ronald'],
      'ronnie': ['ronald'],
      'rose': ['rosemary', 'rosalyn'],
      'rosie': ['rose', 'rosemary'],
      'russ': ['russell'],
      
      // S names
      'sam': ['samuel', 'samantha'],
      'sammy': ['samuel', 'samantha'],
      'sandy': ['sandra', 'alexander'],
      'sara': ['sarah'],
      'scott': ['prescott'],
      'steph': ['stephanie', 'stephen'],
      'steve': ['stephen', 'steven'],
      'stevie': ['stephen', 'steven', 'stephanie'],
      'sue': ['susan', 'suzanne'],
      'susie': ['susan', 'suzanne'],
      
      // T names
      'ted': ['theodore', 'edward'],
      'teddy': ['theodore', 'edward'],
      'terry': ['terence', 'teresa'],
      'tess': ['teresa', 'theresa'],
      'tim': ['timothy'],
      'timmy': ['timothy'],
      'tina': ['christina', 'valentina'],
      'tom': ['thomas'],
      'tommy': ['thomas'],
      'tony': ['anthony', 'antonio'],
      'tori': ['victoria'],
      'trey': ['iii'], // Common for "the third"
      
      // V names
      'vic': ['victor', 'victoria'],
      'vicki': ['victoria'],
      'vicky': ['victoria'],
      
      // W names
      'will': ['william'],
      'willie': ['william'],
      'wes': ['wesley'],
      
      // Z names
      'zach': ['zachary', 'zachariah'],
      'zack': ['zachary', 'zachariah']
    };

    // Build reverse nickname map for lookups
    this.formalToNicknames = {};
    for (const [nickname, formals] of Object.entries(this.nicknames)) {
      for (const formal of formals) {
        if (!this.formalToNicknames[formal]) {
          this.formalToNicknames[formal] = [];
        }
        this.formalToNicknames[formal].push(nickname);
      }
    }
  }

  /**
   * Parse a full name into its components
   * @param {string} fullName - The full name to parse
   * @returns {Object} Parsed name components
   */
  parseName(fullName) {
    if (!fullName || typeof fullName !== 'string') {
      return {
        original: fullName,
        prefix: null,
        firstName: null,
        middleNames: [],
        lastName: null,
        suffix: null,
        confidence: 0,
        pattern: 'unknown'
      };
    }

    // Clean and normalize the input
    const cleanName = this.normalizeName(fullName);
    const parts = cleanName.split(/\s+/).filter(p => p.length > 0);
    
    if (parts.length === 0) {
      return {
        original: fullName,
        prefix: null,
        firstName: null,
        middleNames: [],
        lastName: null,
        suffix: null,
        confidence: 0,
        pattern: 'empty'
      };
    }

    const result = {
      original: fullName,
      prefix: null,
      firstName: null,
      middleNames: [],
      lastName: null,
      suffix: null,
      confidence: 1.0,
      pattern: 'western'
    };

    let workingParts = [...parts];

    // Extract prefix if present
    if (workingParts.length > 1 && this.isPrefix(workingParts[0])) {
      result.prefix = workingParts.shift();
    }

    // Extract suffix if present
    if (workingParts.length > 1) {
      const lastPart = workingParts[workingParts.length - 1];
      if (this.isSuffix(lastPart)) {
        result.suffix = workingParts.pop();
      }
    }

    // Handle remaining parts based on count
    if (workingParts.length === 1) {
      // Single name - could be first or last
      result.firstName = workingParts[0];
      result.confidence = 0.5; // Low confidence for single names
      result.pattern = 'single';
    } else if (workingParts.length === 2) {
      // Two parts - assume firstName lastName
      result.firstName = workingParts[0];
      result.lastName = workingParts[1];
    } else if (workingParts.length === 3) {
      // Three parts - could be first middle last or first compound-last
      if (this.isCompoundIndicator(workingParts[1])) {
        // Compound last name (e.g., "John van Der")
        result.firstName = workingParts[0];
        result.lastName = workingParts.slice(1).join(' ');
        result.pattern = 'compound-surname';
      } else {
        // Standard first middle last
        result.firstName = workingParts[0];
        result.middleNames = [workingParts[1]];
        result.lastName = workingParts[2];
      }
    } else {
      // Four or more parts - complex name
      result.firstName = workingParts[0];
      
      // Check for compound surnames
      let lastNameStartIndex = workingParts.length - 1;
      for (let i = 1; i < workingParts.length - 1; i++) {
        if (this.isCompoundIndicator(workingParts[i])) {
          lastNameStartIndex = i;
          break;
        }
      }
      
      if (lastNameStartIndex < workingParts.length - 1) {
        // Found compound surname
        result.middleNames = workingParts.slice(1, lastNameStartIndex);
        result.lastName = workingParts.slice(lastNameStartIndex).join(' ');
        result.pattern = 'compound-surname';
      } else {
        // No compound surname - treat last part as surname, rest as middle names
        result.middleNames = workingParts.slice(1, -1);
        result.lastName = workingParts[workingParts.length - 1];
      }
    }

    // Try to detect non-Western patterns
    if (this.isAsianPattern(fullName, parts)) {
      result.pattern = 'asian';
      // For Asian names, might need to swap first and last
      if (workingParts.length === 2) {
        // Consider swapping if the first part looks like a surname
        const possibleSwap = {
          firstName: result.lastName,
          lastName: result.firstName
        };
        // Store both interpretations
        result.alternativeInterpretation = possibleSwap;
      }
    }

    return result;
  }

  /**
   * Normalize a name for consistent processing
   * @param {string} name - Name to normalize
   * @returns {string} Normalized name
   */
  normalizeName(name) {
    if (!name) return '';
    
    return name
      .trim()
      .replace(/\s+/g, ' ') // Replace multiple spaces with single space
      .replace(/['']/g, "'") // Normalize apostrophes
      .replace(/[-–—]/g, '-') // Normalize dashes
      .replace(/\./g, '') // Remove periods from abbreviations
      .replace(/,/g, '') // Remove commas
      .toLowerCase(); // Convert to lowercase for processing
  }

  /**
   * Check if a word is a name prefix
   * @param {string} word - Word to check
   * @returns {boolean}
   */
  isPrefix(word) {
    return this.prefixes.has(word.toLowerCase().replace(/\./g, ''));
  }

  /**
   * Check if a word is a name suffix
   * @param {string} word - Word to check
   * @returns {boolean}
   */
  isSuffix(word) {
    const cleaned = word.toLowerCase().replace(/\./g, '');
    // Check for Roman numerals
    if (/^[ivxlcdm]+$/i.test(cleaned) && cleaned.length <= 4) {
      return true;
    }
    return this.suffixes.has(cleaned);
  }

  /**
   * Check if a word is a compound surname indicator
   * @param {string} word - Word to check
   * @returns {boolean}
   */
  isCompoundIndicator(word) {
    return this.compoundIndicators.has(word.toLowerCase());
  }

  /**
   * Detect if name follows Asian naming pattern
   * @param {string} fullName - Original full name
   * @param {Array} parts - Name parts
   * @returns {boolean}
   */
  isAsianPattern(fullName, parts) {
    // Simple heuristic - could be enhanced with character detection
    // Check for common Asian surname patterns at the beginning
    const firstPart = parts[0]?.toLowerCase();
    const commonAsianSurnames = ['kim', 'lee', 'park', 'chen', 'wang', 'zhang', 'li', 'liu', 'yang', 'huang', 'zhao', 'wu', 'zhou', 'xu', 'sun', 'ma', 'zhu', 'hu', 'lin', 'guo', 'he', 'gao', 'luo', 'zheng', 'liang'];
    
    return commonAsianSurnames.includes(firstPart);
  }

  /**
   * Get possible nicknames for a formal name
   * @param {string} formalName - Formal name
   * @returns {Array} Array of possible nicknames
   */
  getNicknames(formalName) {
    if (!formalName) return [];
    const normalized = formalName.toLowerCase();
    return this.formalToNicknames[normalized] || [];
  }

  /**
   * Get possible formal names for a nickname
   * @param {string} nickname - Nickname
   * @returns {Array} Array of possible formal names
   */
  getFormalNames(nickname) {
    if (!nickname) return [];
    const normalized = nickname.toLowerCase();
    return this.nicknames[normalized] || [];
  }

  /**
   * Generate name variations for searching
   * @param {Object} parsedName - Parsed name object
   * @returns {Array} Array of name variations
   */
  generateVariations(parsedName) {
    const variations = new Set();
    
    // Add original
    if (parsedName.firstName && parsedName.lastName) {
      variations.add({
        firstName: parsedName.firstName,
        lastName: parsedName.lastName,
        type: 'original'
      });
    }

    // Add without prefix/suffix
    if (parsedName.firstName && parsedName.lastName) {
      variations.add({
        firstName: parsedName.firstName,
        lastName: parsedName.lastName,
        type: 'clean'
      });
    }

    // Add with middle name as last name
    if (parsedName.firstName && parsedName.middleNames.length > 0) {
      variations.add({
        firstName: parsedName.firstName,
        lastName: parsedName.middleNames[parsedName.middleNames.length - 1],
        type: 'middle-as-last'
      });
    }

    // Add nickname variations
    if (parsedName.firstName) {
      const nicknames = this.getNicknames(parsedName.firstName);
      for (const nickname of nicknames) {
        if (parsedName.lastName) {
          variations.add({
            firstName: nickname,
            lastName: parsedName.lastName,
            type: 'nickname'
          });
        }
      }

      // Also check if the first name IS a nickname
      const formalNames = this.getFormalNames(parsedName.firstName);
      for (const formal of formalNames) {
        if (parsedName.lastName) {
          variations.add({
            firstName: formal,
            lastName: parsedName.lastName,
            type: 'formal'
          });
        }
      }
    }

    // Add alternative interpretation if available (for Asian names)
    if (parsedName.alternativeInterpretation) {
      variations.add({
        firstName: parsedName.alternativeInterpretation.firstName,
        lastName: parsedName.alternativeInterpretation.lastName,
        type: 'alternative'
      });
    }

    // Add hyphenated version if last name has space
    if (parsedName.lastName && parsedName.lastName.includes(' ')) {
      variations.add({
        firstName: parsedName.firstName,
        lastName: parsedName.lastName.replace(/\s+/g, '-'),
        type: 'hyphenated'
      });
    }

    return Array.from(variations);
  }

  /**
   * Format a parsed name back to string
   * @param {Object} parsedName - Parsed name object
   * @param {string} format - Format style ('formal', 'casual', 'lastFirst')
   * @returns {string} Formatted name
   */
  formatName(parsedName, format = 'formal') {
    const parts = [];
    
    switch (format) {
      case 'formal':
        if (parsedName.prefix) parts.push(this.titleCase(parsedName.prefix));
        if (parsedName.firstName) parts.push(this.titleCase(parsedName.firstName));
        if (parsedName.middleNames.length > 0) {
          parts.push(...parsedName.middleNames.map(m => this.titleCase(m)));
        }
        if (parsedName.lastName) parts.push(this.titleCase(parsedName.lastName));
        if (parsedName.suffix) parts.push(parsedName.suffix.toUpperCase());
        break;
        
      case 'casual':
        if (parsedName.firstName) parts.push(this.titleCase(parsedName.firstName));
        if (parsedName.lastName) parts.push(this.titleCase(parsedName.lastName));
        break;
        
      case 'lastFirst':
        if (parsedName.lastName) parts.push(this.titleCase(parsedName.lastName) + ',');
        if (parsedName.firstName) parts.push(this.titleCase(parsedName.firstName));
        if (parsedName.middleNames.length > 0) {
          parts.push(...parsedName.middleNames.map(m => this.titleCase(m)));
        }
        break;
    }
    
    return parts.join(' ');
  }

  /**
   * Convert string to title case
   * @param {string} str - String to convert
   * @returns {string} Title cased string
   */
  titleCase(str) {
    if (!str) return '';
    
    // Handle compound names
    if (str.includes('-')) {
      return str.split('-').map(part => this.titleCase(part)).join('-');
    }
    
    // Handle names with apostrophes (O'Brien, D'Angelo)
    if (str.includes("'")) {
      return str.split("'").map(part => this.titleCase(part)).join("'");
    }
    
    // Check if it's a compound indicator that should stay lowercase
    if (this.isCompoundIndicator(str)) {
      return str.toLowerCase();
    }
    
    // Standard title case
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }
}

export default NameParser;