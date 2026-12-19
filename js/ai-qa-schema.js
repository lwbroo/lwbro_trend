/* Strict projection shared by the client and Worker. No original profile fields. */
const AiQaSchema = (() => {
  const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const GODS = ['日主','比肩','劫財','食神','傷官','偏財','正財','七殺','正官','偏印','正印'];
  const STARS = ['紫微','天機','太陽','武曲','天同','廉貞','天府','太陰','貪狼','巨門','天相','天梁','七殺','破軍'];
  function chart(value) {
    if (!value || !Array.isArray(value.pillars) || ![3,4].includes(value.pillars.length)) throw new Error('INVALID_SUMMARY');
    const pillars = value.pillars.map(p => {
      if (!p || !GAN.includes(p.gan) || p.gan.length !== 1 || !ZHI.includes(p.zhi) || p.zhi.length !== 1 || !GODS.includes(p.shiShenGan)) throw new Error('INVALID_SUMMARY');
      return { gan:p.gan, zhi:p.zhi, shiShenGan:p.shiShenGan };
    });
    const elements = {};
    for (const k of '木火土金水') {
      const n = value.elements && value.elements[k];
      if (!Number.isInteger(n) || n < 0 || n > 8) throw new Error('INVALID_SUMMARY');
      elements[k] = n;
    }
    const palaces = {};
    for (const key of ['命宮','夫妻']) {
      palaces[key] = ((value.palaces || {})[key] || []).filter(s => STARS.includes(s)).slice(0,2);
    }
    return { pillars, elements, palaces };
  }
  function summary(value, scope) {
    const result = { self:chart(value.self) };
    if (scope === 'pair') {
      result.pair = chart(value.pair);
      // Derived day branches express the relationship without raw birth information.
      result.dayBranches = [result.self.pillars[2].zhi,result.pair.pillars[2].zhi];
    }
    return result;
  }
  return { chart, summary };
})();
if (typeof module !== 'undefined') module.exports = AiQaSchema;
