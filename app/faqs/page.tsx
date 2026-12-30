"use client";

import { useState } from "react";
import Link from "next/link";
import { AccountMenu } from "@/components/auth/account-menu";

const faqGroups = [
  {
    title: "Product",
    items: [
      { question: "What is makhana?", answer: "Makhana, also known as fox nuts or lotus seeds, is a traditional snack ingredient enjoyed across India. POKHAR’S brings it to you roasted and seasoned for a flavourful crunch." },
      { question: "What flavours are available?", answer: "Explore the flavours currently listed in the POKHAR’S store. Availability can change, so the product page is the best place to check the latest options." },
      { question: "What ingredients are used in each flavour?", answer: "Ingredients can vary by flavour. Open the relevant product page and check its ingredients section, and always refer to the ingredient list printed on the pack for the most complete and current information." },
      { question: "Does POKHAR’S makhana contain allergens?", answer: "Allergen information is specific to each product. Please read the allergen statement on the product page and the physical pack before consuming. If you are unsure, contact us before ordering." },
      { question: "How should I store makhana?", answer: "Keep the pack properly sealed and store it in a cool, dry place away from direct sunlight and moisture. Follow any storage instructions printed on your pack." },
      { question: "Where can I find nutrition and shelf-life details?", answer: "Please check the nutrition panel, net quantity and best-before date printed on the product pack. Product-specific information may also be shown on its product page." },
    ],
  },
  {
    title: "Delivery & payment",
    items: [
      { question: "Is delivery available at my PIN code?", answer: "Enter your six-digit PIN code in the delivery checker on the product page or during checkout. The checker will confirm whether the address is serviceable." },
      { question: "How much does delivery cost?", answer: "Any applicable delivery charge is shown during the PIN-code check or at checkout before you place the order." },
      { question: "How long will delivery take?", answer: "The estimated delivery window depends on your PIN code and is shown when delivery availability is checked or during checkout." },
      { question: "Which payment methods can I use?", answer: "The payment methods available for your order are displayed at checkout. Please use only the options shown there." },
      { question: "Is Cash on Delivery available?", answer: "Cash on Delivery availability, if offered, is shown for your PIN code during checkout. If it is not displayed, please choose one of the other available payment methods." },
    ],
  },
  {
    title: "Orders & support",
    items: [
      { question: "How can I check my order status?", answer: "Sign in to your POKHAR’S account and open your account or order history to review the order information available there." },
      { question: "Can I change or cancel my order?", answer: "Please contact us as soon as possible with your order details. Changes or cancellation depend on the order’s processing and dispatch status." },
      { question: "What if my order arrives damaged or incorrect?", answer: "Please contact us at officialpokhars@gmail.com with your order number and clear photos of the outer packaging and item received. We’ll review the details and guide you on the next steps." },
      { question: "Can I place a bulk or business order?", answer: "For bulk, gifting or retail enquiries, write to officialpokhars@gmail.com with the quantity and your requirements." },
      { question: "How can I contact POKHAR’S?", answer: "Email us at officialpokhars@gmail.com. Include your order number if your question is about an existing order." },
    ],
  },
];

export default function FAQsPage() {
  const [openItem, setOpenItem] = useState("Product-0");
  return (
    <main className="product-detail-shell pokhars-faq-page">
      <div className="announcement"><span>MADE IN BIHAR</span><b>✳</b><span>HERE TO HELP</span><b>✳</b><span>SNACK HAPPY</span></div>
      <header className="site-header product-detail-header">
        <Link className="brand" href="/" aria-label="POKHAR’S home">
          <span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span><span className="brand-sub">MAKHANA WITH A MOOD</span>
        </Link>
        <nav className="main-nav product-detail-nav">
          <Link href="/#flavours">Flavours</Link><Link href="/#story">Our story</Link><Link href="/#heritage">Mithila vibes</Link>
        </nav>
        <AccountMenu />
        <Link className="product-detail-bag" href="/?openBag=1">YOUR BAG ↗</Link>
      </header>

      <section className="pokhars-faq-layout" aria-labelledby="pokhars-faq-title">
        <aside className="pokhars-faq-sidebar">
          <p className="pokhars-faq-kicker">GOOD TO KNOW</p>
          <h1 id="pokhars-faq-title">Frequently asked questions</h1>
          <p>From the first crunch to the doorstep delivery, find the answers you need.</p>
          <p className="pokhars-faq-contact-line">Still unsure? <a href="mailto:officialpokhars@gmail.com">Write to our team ↗</a></p>
          <Link className="pokhars-faq-back" href="/products/roasted-makhana">← BACK TO YOUR FLAVOUR</Link>
        </aside>

        <div className="pokhars-faq-content">
          {faqGroups.map((group) => (
            <section className="pokhars-faq-group" key={group.title} aria-labelledby={"faq-group-" + group.title.replace(/[^a-z0-9]/gi, "-").toLowerCase()}>
              <h2 id={"faq-group-" + group.title.replace(/[^a-z0-9]/gi, "-").toLowerCase()}>{group.title}</h2>
              <div className="product-faq-list">
                {group.items.map((item, index) => {
                  const id = group.title + "-" + index;
                  const isOpen = openItem === id;
                  return (
                    <article className={isOpen ? "product-faq-item is-open" : "product-faq-item"} key={item.question}>
                      <h3><button type="button" aria-expanded={isOpen} aria-controls={"faq-answer-" + index + "-" + group.title.replace(/[^a-z0-9]/gi, "")} onClick={() => setOpenItem(isOpen ? "" : id)}>
                        <span>{item.question}</span><span className="product-faq-toggle" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="m6 9 6 6 6-6" /></svg></span>
                      </button></h3>
                      <div className="product-faq-answer" id={"faq-answer-" + index + "-" + group.title.replace(/[^a-z0-9]/gi, "")} hidden={!isOpen}><p>{item.answer}</p></div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </section>

      <section className="pokhars-faq-contact" aria-labelledby="pokhars-faq-contact-title">
        <p className="pokhars-faq-kicker">A REAL PERSON, WHEN YOU NEED ONE</p>
        <h2 id="pokhars-faq-contact-title">Still have a question?</h2>
        <div className="pokhars-faq-contact-grid">
          <article><span className="pokhars-faq-icon pokhars-faq-icon-mail" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="m4 7 8 7 8-7" /></svg></span><h3>Email us</h3><p>For product, order and general enquiries.</p><a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com ↗</a></article>
          <article><span className="pokhars-faq-icon pokhars-faq-icon-user" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4 21c.5-4.2 3.3-6.5 8-6.5s7.5 2.3 8 6.5" /></svg></span><h3>Contact POKHAR’S</h3><p>Have a question about an order, our products or a business enquiry? Our team is here to help.</p><Link href="/contact">Visit our contact page ↗</Link></article>
          <article><span className="pokhars-faq-icon pokhars-faq-icon-compass" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m15.8 8.2-2.7 5-4.9 2.6 2.6-4.9 5-2.7Z" /></svg></span><h3>Explore POKHAR’S</h3><p>Discover our roasted makhana flavours and the story rooted in Bihar.</p><Link href="/#story">Discover our story ↗</Link></article>
        </div>
      </section>

      <footer className="site-footer pokhars-faq-footer">
        <div className="pokhars-faq-footer-top">
          <div><p className="footer-kicker">ROOTED IN BIHAR</p><h2>Good mood.<br /><span>Great crunch.</span></h2><p>Thoughtfully made for your everyday snack break.</p></div>
          <a className="pokhars-faq-footer-email" href="mailto:officialpokhars@gmail.com">Have a question? Email us ↗<br /><small>officialpokhars@gmail.com</small></a>
        </div>
        <div className="footer-main">
          <div className="footer-brand-column">
            <Link className="footer-logo-link" href="/" aria-label="POKHAR’S home"><span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span></Link>
            <p>Rooted in Bihar. Made for your snack break.</p>
          </div>
          <div className="footer-links">
            <div><strong>THE GOOD STUFF</strong><Link href="/#flavours">Shop all flavours</Link><Link href="/our-story">Our story</Link></div>
            <div><strong>NEED A HAND?</strong><Link href="/faqs">FAQs</Link><a href="mailto:officialpokhars@gmail.com">Contact us</a></div>
            <div><strong>COME SAY HELLO</strong><a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com</a><span>Made with roots & heart<br />in Bihar, India</span></div>
          </div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} POKHAR’S. All rights reserved.</span><span>Good mood. Great crunch. · Bihar, India</span></div>
      </footer>
    </main>
  );
}
