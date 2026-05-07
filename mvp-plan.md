# MVP Plan: Epic EHR SMART on FHIR Demo

## Description
Single-page ASP.NET WebForms app demonstrating OAuth2 SMART on FHIR authentication with Epic sandbox and live patient data retrieval via Epic FHIR R4 API.

## Tech Stack
- **frontend**: ASP.NET WebForms (.aspx + C# code-behind)
- **backend**: C# .NET Framework 4.8 + SMART on FHIR OAuth2 client
- **database**: SQL Server LocalDB (token + session storage)
- **testing**: Manual + Postman

## Features
1. OAuth2 SMART on FHIR launch — initiates Epic authorization flow, handles callback, stores access/refresh tokens
2. Patient demographics panel — fetches Patient resource from Epic FHIR R4 API and renders name, DOB, MRN, contact
3. Appointment list — queries Appointment FHIR resources for the authenticated patient and displays upcoming visits
4. Token refresh handler — detects expiry and silently re-authorizes without page reload using UpdatePanel
5. Sandbox/prod toggle — config switch between Epic sandbox base URL and production endpoint for easy handoff

## Pages
- Default (Single-Page Dashboard)

## API Endpoints
- GET /authorize — redirects to Epic authorization endpoint with PKCE challenge
- GET /callback — receives code, exchanges for token via Epic token endpoint
- GET /api/patient — server-side proxy: fetches Patient FHIR resource from Epic
- GET /api/appointments — server-side proxy: fetches Appointment FHIR resources from Epic
- POST /api/refresh — exchanges refresh token for new access token

## Data Models
### OAuthSession
Fields: id, accessToken, refreshToken, expiresAt, patientId, createdAt

### PatientSummary
Fields: id, fhirId, mrn, fullName, dob, gender, phone, email

### AppointmentItem
Fields: id, fhirId, patientId, startTime, endTime, status, serviceType
