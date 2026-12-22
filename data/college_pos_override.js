/* _COLLEGE_POS_OVERRIDE — extracted from index.html for performance */
      var _COLLEGE_POS_OVERRIDE = {
        'Tim Tebow': 'QB'  // Played QB at Florida, briefly attempted TE conversion in NFL
      ,'Cam Edwards':'RB'
      // Backtest TEs that are missing 'pos' in COMBINE_DATA and not in D array.
      // Without this override they fall through to the receiving-stats heuristic
      // which defaults to 'WR', causing them to be processed with WR scoring rules
      // (incl. WR tmBonus multiplier). Confirmed via ALL_PLAYERS_DB lookup.
      ,'Brayden Willis':'TE','Cade Stover':'TE','Cameron Latu':'TE','Charlie Woerner':'TE'
      ,'Davis Allen':'TE','Devin Culp':'TE','Grant Calcaterra':'TE','Hunter Long':'TE'
      ,'Jaheim Bell':'TE','Jared Wiley':'TE','Jeremy Ruckert':'TE','Josh Whyle':'TE'
      ,'Luke Farrell':'TE','Payne Durham':'TE','Stephen Sullivan':'TE','Tanner McLachlan':'TE'
      ,'Tip Reiman':'TE','Will Mallory':'TE'
      // Dec 21 2026: tight ends the model was grading as receivers or backs (no position on file, or the NFL roster
      // lists them somewhere else now). Positions from the college rosters. First the drafted ones:
      ,"Alize Mack":"TE","Bucky Hodges":"TE","Caleb Wilson":"TE","Connor Heyward":"TE"
      ,"Luke Lachey":"TE","Robbie Ouzts":"TE","Max Bredeson":"TE","Chris Herndon":"TE"
      ,"Zack Kuntz":"TE","John FitzPatrick":"TE"
      // the other way round: these three were something else in college
      ,"Elijah Higgins":"WR","Tommy Stevens":"QB","Velus Jones Jr.":"WR"
      // undrafted, mostly the 2026 class
      ,"Aidan Quinn":"TE","Alex Bauman":"TE","Amari Niblack":"TE","Austin Samaha":"TE"
      ,"Blake Bosma":"TE","Boden Groen":"TE","Brady Russell":"TE","Brandon Frazier":"TE"
      ,"Brant Kuithe":"TE","Brendan Doyle":"TE","Brett Seither":"TE","Broc Lane":"TE"
      ,"Brody Dalton":"TE","Bryce Caufield":"TE","Bryson Nesbit":"TE","Chase Curtis":"TE"
      ,"Chaz Middleton":"TE","Cody Hardy":"TE","Colin Weber":"TE","Dallas Payne":"TE"
      ,"Dan Dishman":"TE","Dante Daniels":"TE","Devyn Gibbs":"TE","Eni Falayi":"TE"
      ,"Ethan Conner":"TE","Evan Svoboda":"TE","Grayson Barnes":"TE","Heinrich Haarberg":"TE"
      ,"Hudson Habermehl":"TE","Ian Simpson":"TE","Jack Neri":"TE","Jack Velling":"TE"
      ,"Jackson Acker":"TE","Jackson Canaan":"TE","Jake Overman":"TE","Jameson Geers":"TE"
      ,"Javon Charles":"TE","Jaxson Isaac":"TE","Jeremiah Franklin":"TE","Johnny Pascuzzi":"TE"
      ,"Jordan Owens":"TE","Justin Holmes":"TE","Jyrin Johnson":"TE","Kaleb Heatherly":"TE"
      ,"Kamron Beachem":"TE","Khalil Dinkins":"TE","Koby Gross":"TE","Lance Mason":"TE"
      ,"Lawson Albright":"TE","Logan Kyle":"TE","Louis Hansen":"TE","Mareyohn Hrabowski":"TE"
      ,"Matt Lauter":"TE","Miles Kitselman":"TE","Otto Tia":"TE","Quentin Moore":"TE"
      ,"Rohan Jones":"TE","Ryan Miller":"TE","Sage Ennis":"TE","Trace Bruckler":"TE"
      ,"Travaunta Abner":"TE","Trey Miller":"TE","Tyler Moore":"TE"
      };
