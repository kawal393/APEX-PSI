import LegalLayout from "@/components/LegalLayout";

const TermsOfService = () => (
  <LegalLayout title="Terms of Service" lastUpdated="28 February 2026">
    <section>
      <h2>1. Agreement to Terms</h2>
      <p>
        These Terms of Service ("Terms") constitute a legally binding agreement between you and
        APEX INTELLIGENCE EMPIRE, trading as
        <strong> APEX PSI</strong>
        ("Company", "we", "us", "our"), headquartered in Melbourne, Victoria, Australia.
      </p>
      <p>
        By accessing or using our website and compliance verification platform, you agree to be
        bound by these Terms. If you do not agree, you must not use our services.
      </p>
    </section>

    <section>
      <h2>2. Services</h2>
      <p>
        We provide AI compliance verification services for the EU AI Act 2026,
        including but not limited to:
      </p>
      <ul>
        <li><strong>SHIELD Mode</strong> — Private compliance verification using digest-only, post-quantum-signed checks</li>
        <li><strong>SWORD Mode</strong> — Public compliance verification with regulatory ledger publication</li>
      </ul>
      <p>
        APEX PSI records the existence and integrity of a record at a point in time. It does not
        issue binding compliance interpretations, legal precedent, or any determination that a
        record's contents are true, and no service on this site does so.
      </p>
    </section>

    <section>
      <h2>3. Eligibility</h2>
      <p>
        You must be at least 18 years old and have the legal capacity to enter into these Terms.
        If using our services on behalf of an organisation, you represent that you have authority
        to bind that organisation.
      </p>
    </section>

    <section>
      <h2>4. Account Registration</h2>
      <p>
        Certain features require account registration. You are responsible for maintaining the
        confidentiality of your credentials and all activities under your account. You must
        notify us immediately of any unauthorised use.
      </p>
    </section>

    <section>
      <h2>5. Fees and Payment</h2>
      <ul>
        <li>APEX PSI is free at every tier: Free (100 receipts per day), Pro (2,000 receipts per day) and Ultra (20,000 receipts per day) are each priced at $0, and verification is free forever. No card is required.</li>
        <li>Capacity above the published tiers is arranged directly with us; it buys capacity and delivery only, never a finding, a verdict or a different verification result.</li>
        <li>Where any amount is paid for a separate APEX-operated service, refunds are handled in accordance with Australian Consumer Law.</li>
        <li>If pricing ever changes, the change and its effective date will be published on /pricing and on this page before it takes effect.</li>
      </ul>
    </section>

    <section>
      <h2>6. Intellectual Property</h2>
      <p>
        All content, branding, technology, and materials on this platform are the exclusive
        property of APEX INTELLIGENCE EMPIRE.
        You may not reproduce, distribute, or create derivative works without express written permission.
      </p>
      <p>
        <strong>Your IP is protected:</strong> Verification never requires your AI model weights, and
        we do not ask for them. A sealed artefact is verified through its SHA-256 digest, so the
        artefact itself need not be published next to its receipt. That is the entire privacy
        property, and its limits are stated plainly: the action text screened by the compliance
        engine is received and stored by the operator, so the operator sees it, and confidentiality
        against the operator is not a property of this protocol. Section 6.4 of the paper on this
        site states the same limits.
      </p>
    </section>

    <section>
      <h2>7. Acceptable Use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>Use the platform for any unlawful purpose</li>
        <li>Attempt to reverse-engineer, decompile, or disassemble our technology</li>
        <li>Interfere with or disrupt the platform's security features</li>
        <li>Impersonate any person or entity</li>
        <li>Use automated systems to access the platform without permission</li>
      </ul>
    </section>

    <section>
      <h2>8. Disclaimer of Warranties</h2>
      <p>
        Our services are provided "as is" and "as available". To the maximum extent permitted by
        law, we disclaim all warranties, express or implied, including merchantability, fitness
        for a particular purpose, and non-infringement.
      </p>
      <p>
        Our compliance verification provides technical assessment only and does not constitute
        legal advice. You should seek independent legal counsel for regulatory compliance matters.
      </p>
    </section>

    <section>
      <h2>9. Limitation of Liability</h2>
      <p>
        To the maximum extent permitted by law, our total liability for any claim arising from
        or related to these Terms shall not exceed the amount you paid us in the 12 months
        preceding the claim. We are not liable for indirect, incidental, special, consequential,
        or punitive damages.
      </p>
      <p>
        Nothing in these Terms excludes or limits liability that cannot be excluded under
        Australian Consumer Law or other mandatory legislation.
      </p>
    </section>

    <section>
      <h2>10. Indemnification</h2>
      <p>
        You agree to indemnify and hold harmless APEX PSI, its directors, officers,
        and employees from any claims, losses, or damages arising from your use of the platform
        or breach of these Terms.
      </p>
    </section>

    <section>
      <h2>11. Termination</h2>
      <p>
        We may suspend or terminate your access at our discretion if you breach these Terms.
        You may terminate your account at any time by contacting us. Upon termination, your
        right to use the platform ceases immediately.
      </p>
    </section>

    <section>
      <h2>12. Governing Law</h2>
      <p>
        These Terms are governed by the laws of the State of Victoria, Australia. Any disputes
        shall be subject to the exclusive jurisdiction of the courts of Victoria, Australia.
        For EU users, this does not affect your statutory rights under mandatory consumer
        protection laws in your jurisdiction.
      </p>
    </section>

    <section>
      <h2>13. Changes to Terms</h2>
      <p>
        We reserve the right to modify these Terms at any time. Material changes will be
        communicated with at least 30 days' notice. Continued use after changes constitutes
        acceptance.
      </p>
    </section>

    <section>
      <h2>14. Contact</h2>
      <ul>
        <li><strong>APEX INTELLIGENCE EMPIRE</strong></li>
        <li>Melbourne, Victoria, Australia</li>
        <li>Melbourne, Victoria, Australia</li>
        <li>Email: legal@ai-governance-standard.com</li>
      </ul>
    </section>
  </LegalLayout>
);

export default TermsOfService;
