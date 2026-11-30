import db from '../db.js';

const TEST_PHONE = '+79991234568';

const result = db
  .prepare(
    `
      DELETE FROM phone_otp
      WHERE phone_number = ?
    `
  )
  .run(TEST_PHONE);

console.log(
  `Удалено OTP-записей для ${TEST_PHONE}: ${result.changes}.`
);