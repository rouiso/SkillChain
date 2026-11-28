# SkillChain — présentation et échange technique

Ce support accompagne la réalisation et la présentation de l’application Blockchain SkillChain. Il prépare aussi l’échange technique sur les concepts, les choix d’implémentation et l’utilisation de l’IA générative. Il ne remplace pas la démonstration ni la capacité de l’équipe à expliquer le code.

## 1. Présentation du projet

SkillChain est une application décentralisée de gestion de badges de compétences. Un organisme de formation autorisé enregistre une compétence, puis peut délivrer un badge à l’adresse Ethereum d’un apprenant. Un recruteur peut consulter le badge et vérifier sa validité. L’organisme émetteur peut le révoquer sans effacer son historique.

**Problème visé :** les compétences indiquées sur un CV sont difficiles à vérifier rapidement. SkillChain fournit un registre consultable et traçable sur la blockchain. Il atteste de l’émission et de l’état du badge ; il ne certifie pas, à lui seul, la qualité de la formation ni l’identité réelle du détenteur du portefeuille.

## 2. Scénario de démonstration

1. Démarrer Hardhat et déployer `TrainingProvider`, puis `SkillBadge` sur le réseau local.
2. Connecter MetaMask au réseau local Hardhat (RPC `http://127.0.0.1:8545`, chain ID `31337`).
3. Depuis le compte administrateur, autoriser une adresse de fournisseur.
4. Se connecter avec ce fournisseur et enregistrer une compétence, par exemple « Solidity Programming ».
5. Délivrer un badge à l’adresse d’un compte apprenant.
6. Vérifier le badge avec son identifiant, puis rechercher les badges avec l’adresse de l’apprenant.
7. Révoquer le badge depuis son fournisseur émetteur et vérifier qu’il apparaît comme invalide.
8. (Optionnel) Montrer qu’un autre compte ne peut ni administrer les fournisseurs ni révoquer le badge d’un autre organisme.

Les données locales sont temporaires : elles disparaissent lorsque le nœud Hardhat est arrêté. Les adresses de contrat et exemples doivent donc être récupérés après chaque nouveau déploiement.

## 3. Architecture et choix d’implémentation

- **`TrainingProvider.sol`** gère la liste des fournisseurs autorisés. `Ownable` d’OpenZeppelin limite l’administration au propriétaire du contrat.
- **`SkillBadge.sol`** conserve les compétences, les badges et les identifiants associés à un apprenant. Il interroge `TrainingProvider` avant d’autoriser l’ajout d’une compétence ou l’émission d’un badge.
- **Interface React et ethers.js** : MetaMask fournit le compte et signe les transactions ; l’interface appelle les fonctions des contrats et affiche les résultats.
- **Badges non transférables** : le choix pédagogique est un registre de structures Solidity, pas un NFT. Aucun transfert n’est possible parce qu’aucune fonction de transfert n’existe.
- **Révocation et vérification** : seul le fournisseur émetteur peut révoquer son badge. La vérification renvoie `true` uniquement si le badge existe, n’est pas révoqué et son émetteur est toujours autorisé.
- **Historique** : les événements signalent l’autorisation des fournisseurs, l’ajout des compétences, l’émission et la révocation des badges.
- **Confidentialité** : les données de la blockchain sont publiques. Le prototype enregistre des adresses et des informations de compétence, pas de nom, courriel ou document personnel.

## 4. Utilisation de l’IA générative

Un assistant d’IA générative (Copilot) a été utilisé pendant la réalisation comme aide au développement et à la rédaction : structuration du projet, production d’une première implémentation et de tests, ainsi que préparation de la documentation. L’IA a servi d’outil d’assistance, pas d’autorité ni de preuve de correction.

Les résultats ont été examinés et validés avec les outils du projet : compilation Solidity, tests Hardhat, compilation de production du frontend et déploiement local. Les règles d’accès, les données conservées sur la chaîne, la politique de révocation et les limites du prototype restent des choix à comprendre et à justifier par l’équipe.

**Pour présenter cet usage honnêtement :** préciser les outils et contributions réellement utilisés par l’équipe, distinguer les propositions de l’IA des choix humains et signaler toute partie générée qui n’aurait pas été vérifiée. Ne pas revendiquer une vérification de sécurité ou un audit : ce projet n’en a pas subi.

## 5. Questions possibles à l’échange technique

### Pourquoi utiliser deux contrats ?

La gestion des fournisseurs est séparée du registre des compétences et des badges. `SkillBadge` consulte l’interface `ITrainingProvider`, ce qui lui permet de vérifier les autorisations sans dupliquer la liste des fournisseurs. Il faut configurer l’adresse du contrat de fournisseurs lors du déploiement.

### Que garantit une signature MetaMask ?

Elle prouve que le détenteur de la clé a autorisé une transaction ou un message avec cette adresse. Elle ne prouve pas l’identité civile de la personne ni la véracité de son parcours.

### Comment les droits sont-ils contrôlés ?

Le propriétaire de `TrainingProvider` autorise et désactive les fournisseurs. `SkillBadge` réserve les opérations d’écriture sur les compétences et l’émission aux fournisseurs autorisés. La révocation vérifie en plus que l’appelant est l’émetteur du badge.

### Que retourne `verifyBadge` et que se passe-t-il si un fournisseur est désactivé ?

La fonction retourne un booléen. Elle teste l’existence du badge, son absence de révocation et l’autorisation actuelle de son émetteur. Une désactivation rend donc ses badges invalides selon la politique actuelle, sans effacer leur historique.

### Pourquoi les badges ne sont-ils pas des ERC-1155 ?

Le besoin pédagogique peut être satisfait par un registre personnalisé. Il est plus simple à expliquer et évite les risques de transférabilité d’un token. Il n’offre cependant pas la compatibilité avec les outils et marchés ERC-1155.

### Quelles limites de sécurité restent à traiter ?

Le prototype n’a pas fait l’objet d’un audit indépendant. Les données de chaîne sont publiques et immuables, le propriétaire constitue un rôle centralisé, et une erreur d’émission n’a pas de mécanisme général d’annulation. Avant une mise en production, il faudrait notamment revoir les rôles, la gouvernance, les erreurs de saisie, la confidentialité et les tests avec un audit spécialisé.

### Pourquoi des tests automatisés ?

Les tests vérifient les principaux parcours et refus d’accès : autorisation, ajout de compétence, émission, lecture, révocation, émetteur incorrect, adresse invalide et badge inexistant. Ils réduisent le risque de régression, mais ne prouvent pas à eux seuls l’absence de vulnérabilité.

## 6. Vérifications avant la présentation

- [ ] L’application démarre et MetaMask est sur le bon réseau.
- [ ] Les adresses affichées dans la configuration correspondent aux contrats déployés.
- [ ] Les scénarios autorisé, non autorisé et révoqué sont prêts.
- [ ] L’équipe sait expliquer les rôles, les événements, les mappings et la règle de validité.
- [ ] L’équipe peut décrire ce que l’IA a aidé à produire et comment les résultats ont été vérifiés.
- [ ] Les limites du prototype et les données publiques sont annoncées clairement.
