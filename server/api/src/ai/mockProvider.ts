import type { StyleContext } from './context.js';
import type { StylistReply } from './schema.js';

export interface ProviderImagePart {
  mimeType: string;
  base64: string;
}

export interface ProviderMessage {
  role: 'user' | 'assistant';
  text: string;
  /** Optional vision inputs for the latest user turn (OpenAI Responses input_image). */
  images?: ProviderImagePart[];
}

export interface ProviderRequest {
  system: string;
  messages: ProviderMessage[];
  context: StyleContext | null;
}

export interface ProviderUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  thoughtTokens: number | null;
  cachedTokens?: number | null;
}

export interface ProviderResult {
  reply: unknown;
  usage: ProviderUsage;
  model: string | null;
  durationMs: number;
}

export interface TextProvider {
  readonly id: 'mock' | 'gemini' | 'openai';
  complete(request: ProviderRequest): Promise<ProviderResult>;
}

function reply(partial: Partial<StylistReply> & Pick<StylistReply, 'responseText' | 'recommendationType'>): StylistReply {
  return {
    specialist: 'style',
    availability: 'ready',
    source: 'mock',
    outfitTitle: null,
    outfitComponents: [],
    outfitOptions: [],
    suggestedColours: [],
    accessories: [],
    budgetGuidance: null,
    occasion: null,
    followUpQuestions: [],
    shoppingSearchIntent: null,
    tryOnIntent: false,
    savedLookIntent: false,
    lookVisualIntent: false,
    lookVisualPrompt: null,
    generatedMediaId: null,
    ...partial,
  };
}

function asked(history: ProviderMessage[], fragment: string): boolean {
  return history.some((message) => message.role === 'assistant' && message.text.toLowerCase().includes(fragment));
}

export class MockTextProvider implements TextProvider {
  readonly id = 'mock' as const;

  async complete(request: ProviderRequest): Promise<ProviderResult> {
    const latestMessage = request.messages.filter((message) => message.role === 'user').at(-1);
    const latest = latestMessage?.text ?? '';
    const text = latest.toLowerCase();
    const hasImage = Boolean(latestMessage?.images?.length);
    const personal = request.context?.consent ? request.context : null;
    const colourNote = personal?.favouriteColours.length ? ` I kept ${personal.favouriteColours.slice(0, 2).join(' and ')} in mind.` : '';
    const avoidNote = personal?.avoidColours.length ? ` I left out ${personal.avoidColours[0]}.` : '';
    if (/\b(generate|visuali[sz]e|show me (an? )?(image|picture|look)|create (an? )?(image|picture|look)|style my hair|change my hair|restyle|add accessories|make me look)\b/.test(text)) {
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'style_suggestion',
        lookVisualIntent: true,
        lookVisualPrompt: latest.slice(0, 700),
        responseText: hasImage
          ? `I would visualize those changes on your photo${colourNote}${avoidNote}. On the live stylist this becomes a look image; this demonstration reply stays text-only.`
          : `I would create a look visualization for that request${colourNote}${avoidNote}. Attach a photo (or save a profile portrait) on the live stylist so the image can keep your likeness.`,
        outfitTitle: 'Look visualization',
        accessories: ['statement earrings', 'structured bag'],
        followUpQuestions: ['Show me a softer finish for this look.', 'Keep accessories minimal for this outfit.'],
      }) };
    }
    if (hasImage) {
      const photoOptions = [
        {
          title: 'Hero piece, polished-casual',
          whyItWorks: 'Keeps your uploaded garment central with soft structure.',
          components: [
            { name: 'Observed garment as hero', category: 'tops' as const, colour: null, notes: 'Keep the attached piece central.' },
            { name: 'Neutral tailored bottom', category: 'bottoms' as const, colour: 'stone', notes: 'Balances colour without competing.' },
            { name: 'Single metallic accent', category: 'accessories' as const, colour: 'gold', notes: 'One finish so the look stays intentional.' },
          ],
        },
        {
          title: 'Hero piece, sharper office edit',
          whyItWorks: 'Adds a blazer layer for meetings without losing the photo item.',
          components: [
            { name: 'Observed garment as hero', category: 'tops' as const, colour: null, notes: 'Still the focal point.' },
            { name: 'Straight navy trouser', category: 'bottoms' as const, colour: 'navy', notes: 'Clean line under the uploaded piece.' },
            { name: 'Unstructured blazer', category: 'outerwear' as const, colour: 'ivory', notes: 'Optional polish for work.' },
          ],
        },
        {
          title: 'Hero piece, weekend ease',
          whyItWorks: 'Relaxes proportion for daytime while keeping the photo item.',
          components: [
            { name: 'Observed garment as hero', category: 'tops' as const, colour: null, notes: 'Wear as-is from the photo.' },
            { name: 'Soft wide-leg or denim', category: 'bottoms' as const, colour: 'stone', notes: 'More movement for weekend.' },
            { name: 'Simple flat or trainer', category: 'shoes' as const, colour: 'white', notes: 'Keeps the finish casual.' },
          ],
        },
      ];
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'style_suggestion',
        responseText: `Looking at your photo: the piece reads clean and wearable.${colourNote}${avoidNote} Option 1 keeps it polished-casual with a neutral bottom and one metallic accent. Option 2 sharpens it with navy trousers and a soft blazer. Option 3 eases it for weekend with wider bottoms and a simple flat. Which direction fits the occasion?`,
        outfitTitle: photoOptions[0].title,
        outfitComponents: photoOptions[0].components,
        outfitOptions: photoOptions,
        suggestedColours: ['stone', 'ivory', 'navy'],
        followUpQuestions: ['Let\'s refine option 1.', 'Show me shoe and accessory ideas for that look.'],
      }) };
    }
    if (/try[- ]?on|photograph|photo of me/.test(text)) {
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        specialist: 'try_on',
        availability: 'not_connected',
        recommendationType: 'try_on_unavailable',
        tryOnIntent: true,
        responseText: 'Virtual try-on is not connected, so I cannot generate a photograph. I can still describe an outfit concept.',
      }) };
    }
    if (/buy|price|in stock|shop |retailer|superbalist|woolworths|link/.test(text)) {
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        specialist: 'shopping',
        availability: 'not_connected',
        recommendationType: 'shopping_unavailable',
        shoppingSearchIntent: latest.slice(0, 160),
        responseText: 'Verified retailer shopping is not connected. I have not searched a shop, and I do not have a live price or stock result.',
      }) };
    }
    if (/wardrobe|what i own|clothes i have|capsule|already own/.test(text)) {
      const wardrobe = personal?.wardrobePieces ?? [];
      const capsule = personal?.capsulePieces ?? [];
      const capsuleToGet = capsule.filter((line) => !/already in wardrobe/i.test(line));
      const retailer = personal?.retailers?.[0] ?? 'a preferred shop';
      const pickWardrobe = (index: number) => wardrobe.length ? wardrobe[index % wardrobe.length]! : null;
      const pickCapsule = (index: number) => capsuleToGet.length ? capsuleToGet[index % capsuleToGet.length]! : null;
      const wardrobeOnlyAsk = /what i own|clothes i have|already own|only (my )?wardrobe|from my wardrobe/.test(text);

      if (wardrobeOnlyAsk && !wardrobe.length) {
        const capsuleHint = capsuleToGet.length
          ? ` Your capsule checklist still lists basics to buy (for example ${capsuleToGet[0]}).`
          : '';
        return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
          specialist: 'wardrobe',
          availability: 'ready',
          recommendationType: 'clarification',
          responseText: `I do not see any owned wardrobe pieces listed yet.${capsuleHint} Add what you already own in Wardrobe, or ask for shop and capsule ideas meanwhile.`,
          followUpQuestions: ['Show me three shop and capsule outfit ideas.', 'Plan a daytime look once I add wardrobe pieces.'],
        }) };
      }

      const mixedOptions = [0, 1, 2].map((i) => {
        const owned = pickWardrobe(i);
        const capsuleGap = pickCapsule(i);
        const shopGap = `Simple finishing piece from ${retailer}`;
        const components = [
          owned
            ? { name: owned.replace(/\s*[—-].*$/, '').trim(), category: 'tops' as const, colour: null, notes: 'from wardrobe', owned: true as boolean | null }
            : { name: capsuleGap ? capsuleGap.replace(/\s*[—-].*$/, '').trim() : 'Soft knit top in a favourite colour', category: 'tops' as const, colour: null, notes: capsuleGap ? 'capsule basic to get' : 'New shop concept', owned: false as boolean | null },
          {
            name: wardrobeOnlyAsk && pickWardrobe(i + 1)
              ? pickWardrobe(i + 1)!.replace(/\s*[—-].*$/, '').trim()
              : (capsuleGap && owned ? capsuleGap.replace(/\s*[—-].*$/, '').trim() : 'Tailored trouser or skirt in a complementary colour'),
            category: 'bottoms' as const,
            colour: null,
            notes: wardrobeOnlyAsk && pickWardrobe(i + 1)
              ? 'from wardrobe'
              : (capsuleGap && owned ? 'capsule basic to get' : 'New shop concept'),
            owned: wardrobeOnlyAsk && pickWardrobe(i + 1) ? true : false,
          },
          {
            name: shopGap,
            category: 'shoes' as const,
            colour: null,
            notes: 'New shop concept',
            owned: false,
          },
        ];
        return {
          title: wardrobeOnlyAsk ? `Wardrobe mix ${i + 1}` : `Mixed look ${i + 1}`,
          whyItWorks: wardrobeOnlyAsk
            ? 'Centred on pieces you already own.'
            : 'Mixes owned wardrobe pieces with capsule-to-buy and shop finishing ideas.',
          components,
        };
      });

      const hasUnowned = mixedOptions.some((option) => option.components.some((piece) => piece.owned === false));
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        specialist: 'wardrobe',
        availability: 'ready',
        recommendationType: 'style_suggestion',
        occasion: wardrobeOnlyAsk ? 'From your wardrobe' : 'Wardrobe, capsule & shop mix',
        outfitTitle: mixedOptions[0].title,
        outfitComponents: mixedOptions[0].components,
        outfitOptions: mixedOptions,
        suggestedColours: personal?.favouriteColours?.slice(0, 3) ?? [],
        responseText: wardrobeOnlyAsk
          ? `Here are three outfits centred on your wardrobe (what you already own).${colourNote} I only added shop or capsule pieces where something was missing. Which mix feels right?`
          : `Here are three looks that mix wardrobe pieces you own, capsule basics still to buy, and new shop ideas.${colourNote} Option 1, 2, and 3 each combine owned pieces with items to shop. Which direction do you like?`,
        followUpQuestions: ['Let\'s refine option 1.', 'Show me shoe and accessory ideas for that mix.'],
        shoppingSearchIntent: hasUnowned
          ? (personal?.retailers?.length
            ? `capsule and shop finishing pieces ${personal.retailers.slice(0, 2).join(' ')}`
            : 'capsule basics shoes accessories to buy')
          : null,
      }) };
    }
    if (/wedding/.test(text)) {
      const weddingOptions = [
        {
          title: 'Garden midi guest',
          whyItWorks: 'Breathable and guest-appropriate without matching the couple.',
          components: [
            { name: 'Midi dress in breathable fabric', category: 'dresses' as const, colour: 'champagne', notes: 'Choose a cut you already find comfortable.' },
            { name: 'Low or mid heel, or polished flat', category: 'shoes' as const, colour: 'neutral', notes: 'Skip a stiletto if you prefer comfort.' },
            { name: 'Fine gold earrings', category: 'accessories' as const, colour: 'soft gold', notes: 'One delicate finish.' },
          ],
        },
        {
          title: 'Tailored suit guest',
          whyItWorks: 'Polished for evening or cooler venues.',
          components: [
            { name: 'Tailored suit in light fabric', category: 'outerwear' as const, colour: 'sage', notes: 'Soft structure, not black-tie stiff.' },
            { name: 'Simple shell or blouse', category: 'tops' as const, colour: 'ivory', notes: 'Keeps the suit from feeling heavy.' },
            { name: 'Polished flat or low block', category: 'shoes' as const, colour: 'neutral', notes: 'Comfortable for standing.' },
          ],
        },
        {
          title: 'Separated elegant guest',
          whyItWorks: 'Mix-and-match pieces that still read formal enough.',
          components: [
            { name: 'Fluid blouse or wrap top', category: 'tops' as const, colour: 'champagne', notes: 'Soft drape for photos.' },
            { name: 'Wide or midi skirt', category: 'bottoms' as const, colour: 'sage', notes: 'Movement without a full gown.' },
            { name: 'Strappy flat or low heel', category: 'shoes' as const, colour: 'neutral', notes: 'Light finish for a garden setting.' },
          ],
        },
      ];
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'style_suggestion',
        occasion: 'Wedding',
        outfitTitle: weddingOptions[0].title,
        suggestedColours: ['champagne', 'sage', 'soft gold'],
        outfitComponents: weddingOptions[0].components,
        outfitOptions: weddingOptions,
        accessories: ['fine gold earrings'],
        responseText: `For a wedding, here are three guest looks.${colourNote}${avoidNote} Option 1: a champagne midi with a polished flat. Option 2: a sage tailored suit with an ivory shell. Option 3: champagne top with a sage midi skirt. Which direction feels right?`,
        followUpQuestions: asked(request.messages, 'daytime')
          ? ['Show me different shoe and jewellery options for that guest look.']
          : ['Style this for a daytime wedding.', 'Show me shoe and accessory ideas next.'],
        shoppingSearchIntent: personal?.retailers?.length
          ? `wedding guest champagne sage ${personal.retailers.slice(0, 2).join(' ')}`
          : 'wedding guest champagne midi dress sage suit',
        budgetGuidance: personal?.budgetTier ? `Your saved budget band is ${personal.budgetTier}. This is a concept, not a price.` : null,
      }) };
    }
    if (/work|professional|smart-casual|office/.test(text)) {
      const workOptions = [
        {
          title: 'Easy smart-casual',
          whyItWorks: 'Professional without feeling formal.',
          components: [
            { name: 'Relaxed tailored trouser or dark jean', category: 'bottoms' as const, colour: 'navy', notes: 'Straight leg keeps it polished.' },
            { name: 'Knit polo or silk-touch shirt', category: 'tops' as const, colour: 'ivory', notes: 'Skip a stiff dress shirt if you want comfort.' },
            { name: 'Unstructured blazer', category: 'outerwear' as const, colour: 'stone', notes: 'Optional if the office is warm.' },
          ],
        },
        {
          title: 'Monochrome polish',
          whyItWorks: 'Clean lines read intentional in meetings.',
          components: [
            { name: 'Soft ivory knit', category: 'tops' as const, colour: 'ivory', notes: 'Quiet focal point.' },
            { name: 'Stone wide or straight trouser', category: 'bottoms' as const, colour: 'stone', notes: 'Same family as the top.' },
            { name: 'Leather loafer', category: 'shoes' as const, colour: 'navy', notes: 'Grounds the neutrals.' },
          ],
        },
        {
          title: 'Dress-and-layer desk look',
          whyItWorks: 'One piece base with a blazer for air-con offices.',
          components: [
            { name: 'Simple midi or shirt dress', category: 'dresses' as const, colour: 'navy', notes: 'Desk-to-dinner friendly.' },
            { name: 'Light cardigan or blazer', category: 'outerwear' as const, colour: 'ivory', notes: 'Layer when rooms run cold.' },
            { name: 'Low block or loafer', category: 'shoes' as const, colour: 'stone', notes: 'Comfort for a full day.' },
          ],
        },
      ];
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'style_suggestion',
        occasion: 'Work',
        outfitTitle: workOptions[0].title,
        suggestedColours: ['navy', 'ivory', 'stone'],
        outfitComponents: workOptions[0].components,
        outfitOptions: workOptions,
        responseText: `Here are three work looks.${colourNote}${avoidNote} Option 1: navy bottom, ivory knit, soft blazer. Option 2: ivory and stone monochrome with a loafer. Option 3: navy dress with a light layer. Which feels closest to your day? I can add shoe or accessory ideas once you pick one.${personal?.retailers?.length ? ` Tap Shop now to browse ${personal.retailers.slice(0, 2).join(' and ')}.` : ' Tap Shop now to browse matching listings.'}`,
        followUpQuestions: ['Let\'s refine option 1.', 'Show me shoe and accessory ideas for that look.'],
        shoppingSearchIntent: personal?.retailers?.length
          ? `smart casual work navy ivory ${personal.retailers.slice(0, 2).join(' ')}`
          : 'smart casual work navy ivory blazer',
      }) };
    }
    if (/navy/.test(text)) {
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'style_suggestion',
        suggestedColours: ['ivory', 'camel', 'soft white'],
        responseText: 'Navy sits well with ivory, camel, and soft white. A small gold or silver accessory is enough; you do not need a matching navy shoe.',
      }) };
    }
    if (/birthday|summer|party/.test(text)) {
      const partyOptions = [
        {
          title: 'Daytime linen birthday',
          whyItWorks: 'Light fabric stays comfortable and still looks dressed.',
          components: [
            { name: 'Linen shirt or blouse', category: 'tops' as const, colour: 'white', notes: 'Short sleeves if the day is hot.' },
            { name: 'Tailored short or flowing trouser', category: 'bottoms' as const, colour: 'sand', notes: 'Leave room to move.' },
            { name: 'Simple sandal', category: 'shoes' as const, colour: 'sand', notes: 'Easy for outdoor heat.' },
          ],
        },
        {
          title: 'Soft coral sundress',
          whyItWorks: 'One piece for heat with an easy party colour.',
          components: [
            { name: 'Light sundress or midi', category: 'dresses' as const, colour: 'coral', notes: 'Breathable day fabric.' },
            { name: 'Minimal flat or sandal', category: 'shoes' as const, colour: 'white', notes: 'Keeps the look airy.' },
            { name: 'Small crossbody or clutch', category: 'bags' as const, colour: 'sand', notes: 'Hands-free for mingling.' },
          ],
        },
        {
          title: 'White top, movement bottom',
          whyItWorks: 'Separates that photograph cleanly at a garden party.',
          components: [
            { name: 'Crisp white blouse', category: 'tops' as const, colour: 'white', notes: 'Fresh under sun.' },
            { name: 'Flowing sand skirt or trouser', category: 'bottoms' as const, colour: 'sand', notes: 'Movement for dancing.' },
            { name: 'Gold or shell earring', category: 'accessories' as const, colour: 'gold', notes: 'One bright accent.' },
          ],
        },
      ];
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'style_suggestion',
        occasion: 'Summer party',
        outfitTitle: partyOptions[0].title,
        suggestedColours: ['sand', 'coral', 'white'],
        outfitComponents: partyOptions[0].components,
        outfitOptions: partyOptions,
        responseText: 'For a summer birthday, here are three options. Option 1: white linen top with sand bottoms. Option 2: a soft coral sundress. Option 3: white blouse with a flowing sand skirt. Which vibe fits the party? I can suggest shoes or accessories next.',
        followUpQuestions: ['Go with the daytime linen birthday vibe.', 'Show me shoe and accessory ideas next.'],
      }) };
    }
    if (/\b(shoes?|sneakers?|trainers?|accessories|jewellery|jewelry|bag|belt|earrings?)\b/.test(text) && !/try[- ]?on|buy|price|in stock/.test(text)) {
      const sneakerAsk = /\b(sneakers?|trainers?)\b/.test(text);
      const shoeA = sneakerAsk
        ? { name: 'Clean white sneaker', category: 'shoes' as const, colour: 'white', notes: 'Relaxed finish for the same outfit.' }
        : { name: 'Leather loafer', category: 'shoes' as const, colour: 'navy', notes: 'Polished without stealing focus from the outfit.' };
      const shoeB = sneakerAsk
        ? { name: 'Gum-sole trainer', category: 'shoes' as const, colour: 'cream', notes: 'Softer casual take on the same look.' }
        : { name: 'Low block heel or elegant flat', category: 'shoes' as const, colour: 'neutral', notes: 'Choose based on how long you will stand.' };
      const shoeC = sneakerAsk
        ? { name: 'Retro court sneaker', category: 'shoes' as const, colour: 'navy', notes: 'Sporty colour link for the same outfit.' }
        : { name: 'Simple flat or trainer in a clean colour', category: 'shoes' as const, colour: 'white', notes: 'If the day is more casual.' };
      // Intentionally finishing-focused components — produce() merges these onto the prior full outfit.
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'style_suggestion',
        occasion: 'Outfit finishing',
        outfitTitle: sneakerAsk ? 'Same look with sneakers' : 'Finishing pieces for your look',
        suggestedColours: ['navy', 'ivory', 'soft gold'],
        outfitComponents: [shoeA],
        outfitOptions: [
          {
            title: sneakerAsk ? 'White sneaker finish' : 'Polished loafer finish',
            whyItWorks: 'Keeps your chosen outfit and updates the shoes.',
            components: [shoeA],
          },
          {
            title: sneakerAsk ? 'Gum-sole trainer finish' : 'Soft heel finish',
            whyItWorks: 'Same base look with an alternate shoe direction.',
            components: [shoeB],
          },
          {
            title: sneakerAsk ? 'Court sneaker finish' : 'Clean flat finish',
            whyItWorks: 'Same outfit, third finishing direction.',
            components: [shoeC],
          },
        ],
        accessories: sneakerAsk ? [] : ['fine gold earrings', 'slim belt'],
        responseText: sneakerAsk
          ? `Keeping your chosen outfit and swapping in sneakers.${colourNote}${avoidNote} Option 1: clean white sneakers. Option 2: gum-sole trainers. Option 3: navy court sneakers. Each keeps the same garments — only the shoes change.`
          : `Keeping your chosen outfit and adding finishing pieces.${colourNote}${avoidNote} Option 1: navy loafer. Option 2: a low block heel or elegant flat. Option 3: a clean flat or trainer. Each keeps the same garments — only the finish changes.`,
        followUpQuestions: ['Show me jewellery ideas too.', 'Keep the shoes flat for this look.'],
      }) };
    }
    if (/r\s?1[,.]?500|budget|rands?/.test(text)) {
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'clarification',
        budgetGuidance: 'Plan one stronger piece and keep the other pieces simple. I cannot quote a shop price.',
        responseText: 'I can shape an outfit around the budget you named, but verified prices are not available yet.',
        followUpQuestions: asked(request.messages, 'occasion') ? [] : ['Help me style a smart-casual daytime look.'],
      }) };
    }
    if (/heel|comfort/.test(text)) {
      return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
        recommendationType: 'style_suggestion',
        outfitComponents: [
          { name: 'Leather loafer or low block heel', category: 'shoes', colour: 'black', notes: 'A polished flat is a complete choice.' },
        ],
        responseText: 'You can skip high heels. A loafer or a low block keeps a smart outfit comfortable.',
      }) };
    }
    return { durationMs: 0, model: null, usage: { inputTokens: null, outputTokens: null, thoughtTokens: null }, reply: reply({
      recommendationType: 'clarification',
      responseText: 'Tell me the occasion, how formal it should feel, and whether comfort or a colour matters most. I will suggest an outfit concept, not a shop listing.',
      followUpQuestions: ['Help me plan an outfit for a specific occasion.'],
    }) };
  }
}
