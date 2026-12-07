## ADDED Requirements

### Requirement: The office has its own icon
The office window SHALL show the office's own icon and the name "Parks & Recs office" in the browser tab,
bookmarks and history. The icon SHALL be a small picture of the office in the office's colours, readable at the
smallest tab size. Added to a phone's home screen, the office SHALL show the same icon named "Parks & Recs". The
browser SHALL get the icon without the office's key, and the icon SHALL show nothing about agents or work.

#### Scenario: The tab shows the office
- **WHEN** you open the office in a browser
- **THEN** its tab shows the office icon and "Parks & Recs office", not the browser's blank-page globe

#### Scenario: Icon without the key
- **WHEN** a browser that has never had the key asks the office for its icon
- **THEN** the office sends the icon

#### Scenario: Home screen
- **WHEN** you add the office to a phone's home screen
- **THEN** it appears with the office icon, named "Parks & Recs"
