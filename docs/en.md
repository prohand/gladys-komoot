# Komoot

Bring your [Komoot](https://www.komoot.com) hikes, bike rides and runs into Gladys: your last recorded tour, the distance of the week, the month and the year, scenes that react to a new tour, and a dashboard widget.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Komoot** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab of the integration:

- **Email** and **Password**: the ones you sign in to Komoot with. If you sign in with Google, Apple or Facebook, first set a Komoot password in your [account settings](https://account.komoot.com/account/details).
- **Refresh interval**: how often your tours are read, in seconds (15 minutes by default, 5 minutes minimum).

Save, then click **Test the connection**: the integration answers with your Komoot name and your totals of the year. The connection status tells you when Komoot refuses the password or cannot be reached.

The integration only **reads** your tours, it never changes anything on your Komoot account. Your password stays in the Gladys configuration and is only sent to Komoot.

## The Komoot device

Open **Discover** in the integration and add the **Komoot – your name** device. Its sensors:

| Sensor                   | Unit |
| ------------------------ | ---- |
| Last tour (name)         | text |
| Last tour distance       | km   |
| Last tour duration       | min  |
| Last tour elevation gain | m    |
| Last tour average speed  | km/h |
| Distance this week       | km   |
| Distance this month      | km   |
| Distance this year       | km   |
| Tours this year          | —    |
| Elevation gain this year | m    |
| Time out this year       | h    |

Only **recorded** tours count in the totals. The week starts on Monday; the week, month and year follow the time zone of the container (UTC unless the `TZ` variable is set).

## Scenes and dashboards

**Triggers**

- **New Komoot tour recorded**: a hike, ride or run you recorded appeared on Komoot. Filter on the activity (hiking, running, cycling, mountain bike, road cycling, winter sports, other). Variables: name, Komoot sport, distance, duration, elevation gain, average speed, date and link of the tour.
- **New Komoot tour planned**: a tour was planned or saved on Komoot, with the same filter and variables.

The tours already on your account when you install the integration fire nothing; a tour recorded while Gladys was stopped fires at the next start.

**Actions**

- **Refresh the Komoot tours**: reads Komoot now. Outputs: number of new tours, name and distance of the last tour, distance of the week and the year.
- **Get the last Komoot tour**: details of the last recorded tour, of any activity or of one. The `found` output tells whether there is one.
- **Get the Komoot statistics**: tours, distance, time and elevation of the current week, month or year, for all activities or one.

Example: every Sunday at 8 pm, _Get the Komoot statistics_ (week), then send a message built from its `distance_km` and `elevation_up` outputs.

**Widget**

The **Komoot activity** widget shows the distance of the week and the year, the number of tours and the elevation of the year, your five latest tours (opening on komoot.com) and a **Refresh** button.

## Good to know

Komoot has no public API for personal data: the integration uses the API of the Komoot apps, like the open-source Komoot tools. If Komoot changes it, the integration may stop working until an update.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-komoot/issues).
