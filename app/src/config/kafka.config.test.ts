import { kafkaAdapterOptions } from './kafka.config';

describe('kafkaAdapterOptions', () => {
  describe('should_sign_in_as_the_client_id_when_a_password_is_set', () => {
    it('should give SCRAM-SHA-512 options with the client id as the username', () => {
      // Act
      const options = kafkaAdapterOptions('some-service', 'secret-1');

      // Assert
      expect(options).toEqual({
        sasl: { mechanism: 'scram-sha-512', username: 'some-service', password: 'secret-1' },
      });
    });
  });

  describe('should_refuse_to_start_when_the_password_is_empty', () => {
    it('should throw an error that names KAFKA_PASSWORD', () => {
      // Act + Assert
      expect(() => kafkaAdapterOptions('some-service', '')).toThrow('KAFKA_PASSWORD is not set');
    });
  });
});
