// =====================================================================
//  VAREN BOT CONTENT  —  this is the ONLY file you need to edit to
//  change what the bot says, the services, FAQs and website links.
//
//  Rules from WhatsApp (the bot cuts anything longer automatically):
//   - "short" FAQ titles and service "listTitle": max 24 characters
//   - "listDescription" and FAQ "q": max 72 characters
//   - Button labels: max 20 characters
//
//  ⚠️ Every answer marked DRAFT below was written as a placeholder.
//  Replace it with Varen's approved answer before going live.
//  The AI only answers from what is written in this file.
// =====================================================================

module.exports = {
  supportHours: 'Monday to Saturday, 10 am to 7 pm',

  messages: {
    welcomeNew:
      'Welcome to Varen! We offer personalised services to make your everyday life easier. What are you looking for?',
    welcomeBack: (name) =>
      `Welcome back to Varen, ${name}! Great to have you back. How can we help you today?`,
    nextSteps: 'Would you like to explore this service or submit your requirement?',
    exploreLink: (service) => `Here is everything about *${service}* on our website:`,
    requestLink: (service) => `You can submit your *${service}* requirement here. Our team will get back to you after you submit.`,
    handover: (hours) =>
      `I'm connecting you with a member of the Varen team. They will reply right here in this chat.\n\nOur team is available ${hours}. If you message outside these hours, we'll get back to you as soon as we're in.`,
    backToBot: "Thanks for chatting with our team! You're back with the Varen assistant. Type *menu* anytime to see all options.",
    unsupported:
      'Sorry, I can only read text messages and button taps for now. Please type your question, or type *menu* to see all options.',
    menuHint: '_Type *menu* anytime to see all options._',
    noBookings: "I couldn't find any bookings or requests linked to this number yet.",
    bookingsIntro: 'Here are your recent Varen requests. Tap one to see details.',
    askSupportQuestion: (topic) => `Sure. Please type your question about *${topic}* and I'll help you right away.`,
    didThisHelp: 'Did this answer your question?',
    glad: 'Happy to help! Type *menu* anytime if you need anything else.',
    aiError: "Sorry, I'm having trouble answering right now. Let me connect you with our team.",
  },

  // How the services are grouped in the first menu (from the flow document)
  categories: [
    { title: 'Tailoring & Renovation', services: ['tailoring', 'renovation'] },
    { title: 'Designer Services', services: ['designer'] },
    { title: 'Concierge Services', services: ['concierge'] },
  ],

  services: {
    tailoring: {
      name: 'Tailoring',
      listTitle: 'Tailoring',
      listDescription: 'Stitching, alterations and custom outfits',
      intro:
        'Get garments stitched, altered or custom-made by skilled tailors on Varen — from everyday wear to special-occasion outfits.',
      exploreUrl: 'https://varen.life/tailoring', // TODO: confirm real URL
      requestUrl: 'https://varen.life/tailoring/request', // TODO: confirm real URL
      faqs: [
        {
          short: 'Garments we stitch',
          q: 'What garments can I get stitched?',
          a: 'DRAFT: Our tailors stitch a wide range of garments, including kurtas, shirts, trousers, blouses, dresses, suits and ethnic wear. Share your requirement and the tailor will confirm.',
        },
        {
          short: 'Using my own fabric',
          q: 'Can I provide my own fabric?',
          a: 'DRAFT: Yes. You can give your own fabric to the tailor, or ask for help sourcing it when you submit your request.',
        },
        {
          short: 'Giving measurements',
          q: 'How do I provide measurements?',
          a: 'DRAFT: You can share measurements in the request form, send a well-fitting sample garment, or ask for a measurement visit where available.',
        },
      ],
    },

    renovation: {
      name: 'Home Renovation',
      listTitle: 'Home Renovation',
      listDescription: 'Renovation, interiors, floor plans, architecture',
      intro:
        'Plan and carry out home renovation, interiors, floor plans and architecture work with verified professionals on Varen.',
      exploreUrl: 'https://varen.life/home-renovation', // TODO: confirm real URL
      requestUrl: 'https://varen.life/home-renovation/request', // TODO: confirm real URL
      faqs: [
        {
          short: 'Services offered',
          q: 'What services are offered?',
          a: 'DRAFT: Renovation, interior design, floor plans and architecture services through professionals listed on Varen.',
        },
        {
          short: 'Custom floor plan',
          q: 'Can I get a customised floor plan?',
          a: 'DRAFT: Yes. Submit your requirement with your space details and a professional will work with you on a customised floor plan.',
        },
        {
          short: 'Consult an architect',
          q: 'Can I consult an architect?',
          a: 'DRAFT: Yes. You can request a consultation with an architect through Varen. Submit a request and we will connect you.',
        },
      ],
    },

    designer: {
      name: 'Designer Services',
      listTitle: 'Designer Services',
      listDescription: 'Work with fashion and design professionals',
      intro:
        'Connect with designers on Varen for custom designs, styling and design consultations for your project.',
      exploreUrl: 'https://varen.life/designers', // TODO: confirm real URL
      requestUrl: 'https://varen.life/designers/request', // TODO: confirm real URL
      faqs: [
        {
          short: 'Designers available',
          q: 'What kind of designers are available on Varen?',
          a: 'DRAFT: Varen lists independent designers and design studios. Tell us about your project and we will suggest suitable designers.',
        },
        {
          short: 'Share my references',
          q: 'Can I share my own design references?',
          a: 'DRAFT: Yes. You can share photos, sketches or links as references when you submit your request.',
        },
        {
          short: 'Connect with designer',
          q: 'How do I connect with a designer for my project?',
          a: 'DRAFT: Submit a request with your project details. Varen will match you with a designer who will get in touch.',
        },
      ],
    },

    concierge: {
      name: 'Concierge Services',
      listTitle: 'Concierge Services',
      listDescription: 'Personal assistance, errands and arrangements',
      intro:
        'Let Varen handle personal assistance, errands and arrangements so you can focus on what matters.',
      exploreUrl: 'https://varen.life/concierge', // TODO: confirm real URL
      requestUrl: 'https://varen.life/concierge/request', // TODO: confirm real URL
      faqs: [
        {
          short: 'Tasks Varen handles',
          q: 'What tasks can Varen handle?',
          a: 'DRAFT: Personal assistance, errands and arrangements. Tell us what you need and we will confirm whether we can help.',
        },
        {
          short: 'Choose a date',
          q: 'Can I request a specific date?',
          a: 'DRAFT: Yes. Choose your preferred date in the request form and the team will confirm availability.',
        },
        {
          short: 'How booking works',
          q: 'How does booking work?',
          a: 'DRAFT: Submit your request on our website, the team confirms the details and timing with you, and then the service is carried out.',
        },
      ],
    },
  },

  // "Customer Support" menu for existing customers (from the flow document)
  supportCategories: [
    { id: 'booking', title: 'Booking enquiry', description: 'Questions about an existing booking' },
    { id: 'modify', title: 'Modify a booking', description: 'Change date, details or requirements' },
    { id: 'cancel', title: 'Cancellation', description: 'Cancel a booking or request' },
    { id: 'payment', title: 'Payment query', description: 'Payments, invoices and refunds' },
    { id: 'complaint', title: 'Service complaint', description: 'Something went wrong with a service' },
    { id: 'other', title: 'Other queries', description: 'Anything else' },
  ],

  // Extra facts the AI may use. Write plain sentences. Keep to approved information.
  extraKnowledge: `
- Varen website: https://varen.life
- Customer support hours: Monday to Saturday, 10 am to 7 pm (DRAFT - confirm).
- Changes, cancellations, refunds and payment problems are always handled by a Varen team member. The assistant must not promise refunds, discounts, prices or dates.
`,
};
