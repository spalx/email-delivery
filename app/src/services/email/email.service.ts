import { SendEmailDTO, DidSendEmailDTO } from '@spalx/email-delivery-pkg';

import strategyRegistry from '@/strategies/index';
import { EmailProvider } from '@/common/constants';
import EmailProviderStrategy from '@/strategies/email-provider/email-provider.strategy';
import emailMetrics from '@/common/telemetry/email-metrics';

class EmailService {
  async sendEmail(data: SendEmailDTO): Promise<DidSendEmailDTO> {
    const emailProviderStrategy: EmailProviderStrategy = strategyRegistry.getStrategy(
      EmailProvider.Mailgun
    ) as EmailProviderStrategy;

    await emailMetrics.measure(EmailProvider.Mailgun, () => emailProviderStrategy.sendEmail(data));

    return {
      // We don't want to send the full request data, because body can be too big
      from: data.from,
      to: data.to,
      subject: data.subject,
    };
  }
}

export default new EmailService();
