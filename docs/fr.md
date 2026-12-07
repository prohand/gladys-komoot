# Komoot

Retrouvez dans Gladys vos randonnées, sorties vélo et courses [Komoot](https://www.komoot.com) : votre dernière sortie enregistrée, la distance de la semaine, du mois et de l'année, des scènes qui réagissent à une nouvelle sortie et un widget de tableau de bord.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Komoot** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** de l'intégration :

- **E-mail** et **Mot de passe** : ceux de votre connexion Komoot. Si vous vous connectez avec Google, Apple ou Facebook, définissez d'abord un mot de passe Komoot dans les [paramètres de votre compte](https://account.komoot.com/account/details).
- **Intervalle de rafraîchissement** : fréquence de lecture de vos sorties, en secondes (15 minutes par défaut, 5 minutes minimum).

Enregistrez, puis cliquez sur **Tester la connexion** : l'intégration répond avec votre nom Komoot et vos totaux de l'année. L'état de connexion vous prévient si Komoot refuse le mot de passe ou ne répond pas.

L'intégration ne fait que **lire** vos sorties : elle ne modifie jamais rien sur votre compte Komoot. Votre mot de passe reste dans la configuration de Gladys et n'est envoyé qu'à Komoot.

## L'appareil Komoot

Ouvrez **Découverte** dans l'intégration et ajoutez l'appareil **Komoot – votre nom**. Ses capteurs :

| Capteur                          | Unité |
| -------------------------------- | ----- |
| Dernière sortie (nom)            | texte |
| Distance de la dernière sortie   | km    |
| Durée de la dernière sortie      | min   |
| Dénivelé positif dernière sortie | m     |
| Vitesse moyenne dernière sortie  | km/h  |
| Distance cette semaine           | km    |
| Distance ce mois-ci              | km    |
| Distance cette année             | km    |
| Sorties cette année              | —     |
| Dénivelé positif cette année     | m     |
| Temps passé dehors cette année   | h     |

Seules les sorties **enregistrées** comptent dans les totaux. La semaine commence le lundi ; semaine, mois et année suivent le fuseau horaire du conteneur (UTC sauf si la variable `TZ` est définie).

## Scènes et tableaux de bord

**Déclencheurs**

- **Nouvelle sortie Komoot enregistrée** : une randonnée, une sortie vélo ou une course enregistrée est apparue sur Komoot. Filtre sur l'activité (randonnée, course à pied, vélo, VTT, vélo de route, sports d'hiver, autre). Variables : nom, sport Komoot, distance, durée, dénivelé positif, vitesse moyenne, date et lien de la sortie.
- **Nouvel itinéraire Komoot planifié** : un itinéraire a été planifié ou enregistré sur Komoot, avec le même filtre et les mêmes variables.

Les sorties déjà présentes sur votre compte à l'installation ne déclenchent rien ; une sortie enregistrée pendant que Gladys était arrêté déclenche au démarrage suivant.

**Actions**

- **Rafraîchir les sorties Komoot** : lit Komoot tout de suite. Sorties : nombre de nouvelles sorties, nom et distance de la dernière sortie, distance de la semaine et de l'année.
- **Lire la dernière sortie Komoot** : détails de la dernière sortie enregistrée, toutes activités confondues ou d'une seule. La sortie `found` indique s'il y en a une.
- **Lire les statistiques Komoot** : sorties, distance, durée et dénivelé de la semaine, du mois ou de l'année en cours, pour toutes les activités ou une seule.

Exemple : chaque dimanche à 20 h, _Lire les statistiques Komoot_ (semaine), puis envoyer un message construit avec ses sorties `distance_km` et `elevation_up`.

**Widget**

Le widget **Activité Komoot** affiche la distance de la semaine et de l'année, le nombre de sorties et le dénivelé de l'année, vos cinq dernières sorties (qui s'ouvrent sur komoot.com) et un bouton **Rafraîchir**.

## Bon à savoir

Komoot n'a pas d'API publique pour les données personnelles : l'intégration utilise l'API des applications Komoot, comme les outils Komoot open source. Si Komoot la modifie, l'intégration peut cesser de fonctionner jusqu'à une mise à jour.

## Aide

Une question, un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-komoot/issues).
