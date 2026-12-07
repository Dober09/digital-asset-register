-- MySQL dump 10.13  Distrib 8.0.46, for Linux (x86_64)
--
-- Host: localhost    Database: DARS_DB
-- ------------------------------------------------------
-- Server version	8.0.46-0ubuntu0.24.04.5

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

CREATE SCHEMA IF NOT EXISTS `DARS_DB` ;
USE `DARS_DB`;

--
-- Table structure for table `Asset`
--

DROP TABLE IF EXISTS `Asset`;

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Asset` (
  `idAsset` int NOT NULL AUTO_INCREMENT,
  `Owner_of_Asset` varchar(13) NOT NULL,
  `Asset_Identifier` varchar(50) NOT NULL,
  `Asset_Descriptor` varchar(145) NOT NULL,
  PRIMARY KEY (`idAsset`),
  UNIQUE KEY `idAsset_UNIQUE` (`idAsset`),
  UNIQUE KEY `Asset_Identifier_UNIQUE` (`Asset_Identifier`),
  KEY `Owner_idx` (`Owner_of_Asset`),
  CONSTRAINT `fk_Owner` FOREIGN KEY (`Owner_of_Asset`) REFERENCES `Asset_Owner` (`ID_num`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Asset`
--

LOCK TABLES `Asset` WRITE;
/*!40000 ALTER TABLE `Asset` DISABLE KEYS */;
/*!40000 ALTER TABLE `Asset` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Asset_Control`
--

DROP TABLE IF EXISTS `Asset_Control`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Asset_Control` (
  `LogID` int NOT NULL AUTO_INCREMENT,
  `Date` date NOT NULL,
  `EntryTime` time NOT NULL,
  `ExitTime` time NOT NULL,
  `Asset` int NOT NULL,
  `Security` varchar(13) NOT NULL,
  PRIMARY KEY (`LogID`),
  KEY `Asset_idx` (`Asset`),
  KEY `Security_idx` (`Security`),
  CONSTRAINT `fk_Ctrl_Asset` FOREIGN KEY (`Asset`) REFERENCES `Asset` (`idAsset`),
  CONSTRAINT `fk_Security` FOREIGN KEY (`Security`) REFERENCES `Asset_Security` (`ID_num`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Asset_Control`
--

LOCK TABLES `Asset_Control` WRITE;
/*!40000 ALTER TABLE `Asset_Control` DISABLE KEYS */;
/*!40000 ALTER TABLE `Asset_Control` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Asset_Owner`
--

DROP TABLE IF EXISTS `Asset_Owner`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Asset_Owner` (
  `ID_num` varchar(13) NOT NULL,
  `Name` varchar(45) NOT NULL,
  `Surname` varchar(45) NOT NULL,
  `Passcode_hashed` varchar(255) NOT NULL,
  `Email` varchar(255) NOT NULL,
  `Phone` varchar(15) NOT NULL,
  PRIMARY KEY (`ID_num`),
  UNIQUE KEY `ID_num_UNIQUE` (`ID_num`),
  UNIQUE KEY `Email_UNIQUE` (`Email`),
  UNIQUE KEY `Phone_UNIQUE` (`Phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Asset_Owner`
--

LOCK TABLES `Asset_Owner` WRITE;
/*!40000 ALTER TABLE `Asset_Owner` DISABLE KEYS */;
/*!40000 ALTER TABLE `Asset_Owner` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Asset_Security`
--

DROP TABLE IF EXISTS `Asset_Security`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Asset_Security` (
  `ID_num` varchar(13) NOT NULL,
  `Name` varchar(45) NOT NULL,
  `Surname` varchar(45) NOT NULL,
  `Passcode_hashed` varchar(255) NOT NULL,
  `Email` varchar(255) NOT NULL,
  `Phone` varchar(15) NOT NULL,
  PRIMARY KEY (`ID_num`),
  UNIQUE KEY `ID_num_UNIQUE` (`ID_num`),
  UNIQUE KEY `Email_UNIQUE` (`Email`),
  UNIQUE KEY `Phone_UNIQUE` (`Phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Asset_Security`
--

LOCK TABLES `Asset_Security` WRITE;
/*!40000 ALTER TABLE `Asset_Security` DISABLE KEYS */;
/*!40000 ALTER TABLE `Asset_Security` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Asset_Transfer`
--

DROP TABLE IF EXISTS `Asset_Transfer`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Asset_Transfer` (
  `LogID` int NOT NULL AUTO_INCREMENT,
  `Date` datetime NOT NULL,
  `Original_Owner` varchar(13) NOT NULL,
  `New_Owner` varchar(13) NOT NULL,
  `Asset` int NOT NULL,
  PRIMARY KEY (`LogID`),
  UNIQUE KEY `LogID_UNIQUE` (`LogID`),
  KEY `Provider_idx` (`Original_Owner`),
  KEY `Asset_idx` (`Asset`),
  KEY `fk_Nw_Owner_idx` (`New_Owner`),
  CONSTRAINT `fk_Nw_Owner` FOREIGN KEY (`New_Owner`) REFERENCES `Asset_Owner` (`ID_num`),
  CONSTRAINT `fk_Og_Owner` FOREIGN KEY (`Original_Owner`) REFERENCES `Asset_Owner` (`ID_num`),
  CONSTRAINT `fk_Trans_Asset` FOREIGN KEY (`Asset`) REFERENCES `Asset` (`idAsset`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Asset_Transfer`
--

LOCK TABLES `Asset_Transfer` WRITE;
/*!40000 ALTER TABLE `Asset_Transfer` DISABLE KEYS */;
/*!40000 ALTER TABLE `Asset_Transfer` ENABLE KEYS */;
UNLOCK TABLES;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `Asset_Transfer_AFTER_INSERT` AFTER INSERT ON `Asset_Transfer` FOR EACH ROW BEGIN
	UPDATE Asset
    SET Owner_of_Asset = NEW.New_Owner
    WHERE idAsset = NEW.Asset;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-04  8:51:33
