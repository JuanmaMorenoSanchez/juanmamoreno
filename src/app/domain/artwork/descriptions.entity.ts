export interface Descriptions {
  tokenId: string;
  translated: Array<TranslatedDescription>;
}

export interface TranslatedDescription {
  lang: string;
  shortDesc: string;
  /**
   * The literal, searchable things in the painting — "a deer", "a swimming
   * pool" — written by the vision model at mint. The image's alt words and the
   * artwork's schema.org keywords. Absent for anything described before this
   * existed, or that the model found nothing nameable in.
   */
  subjects?: string[];
}
