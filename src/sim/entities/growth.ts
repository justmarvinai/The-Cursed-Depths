import { type Attribute, LEVEL, xpFor } from '../../content/progress.ts';
import { type Attributes, noAttributes } from '../items/stats.ts';

/** Experience, level and attributes of the hero. */
export class Growth {
  charLevel = 1;
  xp = 0;
  points = 0;
  readonly attributes: Attributes = noAttributes();

  get needed(): number {
    return xpFor(this.charLevel);
  }

  /** Returns how many levels were gained. */
  gain(amount: number): number {
    if (this.charLevel >= LEVEL.most) return 0;
    this.xp += amount;
    let gained = 0;
    while (this.charLevel < LEVEL.most && this.xp >= this.needed) {
      this.xp -= this.needed;
      this.charLevel++;
      this.points += LEVEL.points;
      gained++;
    }
    if (this.charLevel >= LEVEL.most) this.xp = 0;
    return gained;
  }

  raise(attribute: Attribute): boolean {
    if (this.points <= 0) return false;
    this.points--;
    this.attributes[attribute]++;
    return true;
  }

  /** All points back, to be spent again. */
  forget(): void {
    for (const id of Object.keys(this.attributes) as Attribute[]) {
      this.points += this.attributes[id];
      this.attributes[id] = 0;
    }
  }
}
