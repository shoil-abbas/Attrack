# Firebase Studio

This is a NextJS starter in Firebase Studio.

To get started, take a look at src/app/page.tsx.

## Biometric Data Consent and Data Handling (Face Recognition)

This application includes an AI-powered face recognition feature for attendance verification. The system is designed with user privacy and data security as a top priority.

### Consent

Before a user (student) can enroll in face recognition, they must provide explicit consent. The application will present a clear consent dialog explaining how their data will be used and stored. Enrollment cannot proceed without this consent.

### Data Storage and Retention

- **No Raw Images Stored**: The system **never** stores raw images or photographs of a user's face on the server.
- **Face Enrollment Data**: During the enrollment process, the on-device machine learning model creates a mathematical representation of the user's facial features (an "embedding" or "template"). This template is then hashed (using a secure, one-way hashing algorithm with a salt) before being transmitted to the server.
- **Stored Hash**: Only this salted hash (`faceEnrollmentHash`) is stored in the user's profile in the database. This hash is irreversible, meaning the original face template cannot be reconstructed from it. It is used only for the purpose of comparing against a newly generated template during an attendance check.
- **Attendance Attestation**: When a student uses face recognition to mark their attendance, the on-device comparison results in a score. This score, along with a boolean pass/fail status and a timestamp, is sent to the server. The server creates a signed, immutable attestation record for that attendance event. No images or face templates are part of this record.

By storing only an irreversible hash, we ensure that the user's raw biometric data is never at risk of exposure from the server-side database.

## Geofence Validation

The attendance system includes geofence validation to ensure students are physically present for a class.

### Configuration

Each class can be configured with a `geofence` in the database, consisting of:
- `lat`: The latitude of the classroom or building center.
- `lng`: The longitude of the classroom or building center.
- `radiusMeters`: The radius in meters from the center that defines the valid area.

### Tuning Radius and Accuracy

- **Radius (`radiusMeters`)**: This should be set based on the physical size of your campus or building. A typical starting value might be **30-50 meters**. For a large campus, you might increase this, but a smaller value is more secure.
- **Accuracy (`accuracy`)**: The validation logic accounts for the device's reported location accuracy. The check is `distance <= radius + accuracy`.
- **Poor Accuracy Fallback**: If a device reports very poor accuracy (e.g., > 60 meters), the server may reject the check, and the client application should fall back to a different attendance method like QR code scanning. This prevents users from spoofing their location from far away with low accuracy.
